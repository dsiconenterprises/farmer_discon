import { NextRequest, NextResponse } from 'next/server';
import clientPromise, { COLLECTIONS, DB_NAME } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { currentUser } from '@clerk/nextjs/server';

const COLLECTION_NAME = COLLECTIONS.INVENTORY_PRODUCT_SERIALS;

// ─── GET ───────────────────────────────────────────────────────────────────────
export async function GET(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user?.emailAddresses?.[0]) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const page = parseInt(searchParams.get('page') || '1');
        const limit = parseInt(searchParams.get('limit') || '50');
        const skip = (page - 1) * limit;

        const search = searchParams.get('search') || '';
        const productId = searchParams.get('productId');
        const warehouseId = searchParams.get('warehouseId');
        const assignedTo = searchParams.get('assignedTo');
        const supplierId = searchParams.get('supplierId');
        const status = searchParams.get('status');
        const condition = searchParams.get('condition');

        const client = await clientPromise;
        if (!DB_NAME) return NextResponse.json({ error: 'Database not found' }, { status: 404 });

        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        const query: any = {};
        if (search) query.serialNumber = { $regex: search, $options: 'i' };
        if (productId) { try { query.productId = new ObjectId(productId); } catch (_) { } }
        if (warehouseId) { try { query.warehouseId = new ObjectId(warehouseId); } catch (_) { } }
        if (assignedTo) { try { query.assignedTo = new ObjectId(assignedTo); } catch (_) { } }
        if (supplierId) { try { query.supplierId = new ObjectId(supplierId); } catch (_) { } }
        if (status) query.status = status;
        if (condition) query.condition = condition;

        const [data, total] = await Promise.all([
            collection.find(query).sort({ serialNumber: 1 }).skip(skip).limit(limit).toArray(),
            collection.countDocuments(query),
        ]);

        return NextResponse.json({
            data,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        });
    } catch (error) {
        console.error('Error fetching product serials:', error);
        return NextResponse.json({ error: 'Failed to fetch product serials' }, { status: 500 });
    }
}

// ─── PATCH ─────────────────────────────────────────────────────────────────────
// Update one or many serials: assign / return / location / notes / status / transfer
// Body: { serialIds: string[], action: 'assign'|'return'|'location'|'transfer'|'update', ...payload }
export async function PATCH(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user?.emailAddresses?.[0]) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const byUserId = user.id;

        if (!DB_NAME) return NextResponse.json({ error: 'Database not found' }, { status: 404 });

        const body = await request.json();
        const { serialIds, action } = body;

        if (!serialIds || !Array.isArray(serialIds) || serialIds.length === 0) {
            return NextResponse.json({ error: 'serialIds array is required' }, { status: 400 });
        }
        if (!action) {
            return NextResponse.json({ error: 'action is required' }, { status: 400 });
        }

        const client = await clientPromise;
        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);
        const objectIds = serialIds.map((id: string) => new ObjectId(id));
        const now = new Date();

        let updateDoc: any = {};
        let historyEntry: any = { timestamp: now, by: byUserId };

        switch (action) {
            // ── Assign to employee ──────────────────────────────────────────
            case 'assign': {
                const { assignedTo, notes, location } = body;
                if (!assignedTo) return NextResponse.json({ error: 'assignedTo is required' }, { status: 400 });

                // Validate all selected serials are currently "In Stock"
                const serials = await collection.find({ _id: { $in: objectIds } }).toArray();
                const nonAvailable = serials.filter(s => s.status !== 'In Stock');
                if (nonAvailable.length > 0) {
                    return NextResponse.json({
                        error: `${nonAvailable.length} serial(s) are not In Stock: ${nonAvailable.map(s => s.serialNumber).join(', ')}`
                    }, { status: 400 });
                }

                updateDoc = {
                    $set: {
                        status: 'Assigned',
                        assignedTo: new ObjectId(assignedTo),
                        assignedDate: now,
                        ...(location ? { location } : {}),
                        ...(notes ? { notes } : {}),
                        updatedAt: now,
                    },
                    $push: {
                        history: {
                            ...historyEntry,
                            action: 'assigned',
                            assignedTo: new ObjectId(assignedTo),
                            ...(location ? { location } : {}),
                            ...(notes ? { notes } : {}),
                        }
                    }
                };
                break;
            }

            // ── Return to warehouse ─────────────────────────────────────────
            case 'return': {
                const { notes, condition } = body;

                const serials = await collection.find({ _id: { $in: objectIds } }).toArray();
                const notAssigned = serials.filter(s => s.status !== 'Assigned');
                if (notAssigned.length > 0) {
                    return NextResponse.json({
                        error: `${notAssigned.length} serial(s) are not Assigned: ${notAssigned.map(s => s.serialNumber).join(', ')}`
                    }, { status: 400 });
                }

                updateDoc = {
                    $set: {
                        status: 'In Stock',
                        ...(condition ? { condition } : {}),
                        ...(notes ? { notes } : {}),
                        updatedAt: now,
                    },
                    $unset: { assignedTo: '', assignedDate: '' },
                    $push: {
                        history: {
                            ...historyEntry,
                            action: 'returned',
                            ...(condition ? { condition } : {}),
                            ...(notes ? { notes } : {}),
                        }
                    }
                };
                break;
            }

            // ── Update location / notes only ────────────────────────────────
            case 'location': {
                const { location, notes } = body;
                if (!location && !notes) {
                    return NextResponse.json({ error: 'location or notes is required' }, { status: 400 });
                }

                updateDoc = {
                    $set: {
                        ...(location !== undefined ? { location } : {}),
                        ...(notes !== undefined ? { notes } : {}),
                        updatedAt: now,
                    },
                    $push: {
                        history: {
                            ...historyEntry,
                            action: 'location_updated',
                            ...(location ? { location } : {}),
                            ...(notes ? { notes } : {}),
                        }
                    }
                };
                break;
            }

            // ── Transfer to another warehouse ───────────────────────────────
            case 'transfer': {
                const { toWarehouseId, notes } = body;
                if (!toWarehouseId) return NextResponse.json({ error: 'toWarehouseId is required' }, { status: 400 });

                // Read current warehouseId from first serial (all should be same warehouse)
                const firstSerial = await collection.findOne({ _id: objectIds[0] });
                const fromWarehouseId = firstSerial?.warehouseId;

                updateDoc = {
                    $set: {
                        warehouseId: new ObjectId(toWarehouseId),
                        status: 'In Stock',
                        ...(notes ? { notes } : {}),
                        updatedAt: now,
                    },
                    $unset: { assignedTo: '', assignedDate: '' },
                    $push: {
                        history: {
                            ...historyEntry,
                            action: 'transferred',
                            fromWarehouseId,
                            toWarehouseId: new ObjectId(toWarehouseId),
                            ...(notes ? { notes } : {}),
                        }
                    }
                };
                break;
            }

            // ── Generic field update (status, condition, notes, location) ───
            case 'update': {
                const { status, condition, notes, location } = body;
                const setFields: any = { updatedAt: now };
                if (status) setFields.status = status;
                if (condition) setFields.condition = condition;
                if (notes !== undefined) setFields.notes = notes;
                if (location !== undefined) setFields.location = location;

                updateDoc = {
                    $set: setFields,
                    $push: {
                        history: {
                            ...historyEntry,
                            action: 'updated',
                            ...(status ? { status } : {}),
                            ...(condition ? { condition } : {}),
                            ...(notes ? { notes } : {}),
                            ...(location ? { location } : {}),
                        }
                    }
                };
                break;
            }

            default:
                return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
        }

        await collection.updateMany({ _id: { $in: objectIds } }, updateDoc);

        return NextResponse.json({ success: true, updated: serialIds.length });
    } catch (error) {
        console.error('Error updating product serials:', error);
        return NextResponse.json({ error: 'Failed to update product serials' }, { status: 500 });
    }
}
