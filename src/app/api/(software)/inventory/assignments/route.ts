import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@clerk/nextjs/server';
import clientPromise, { DB_NAME, COLLECTIONS } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

// ─── GET ───────────────────────────────────────────────────────────────────────
// Returns a grouped view of assignments derived from product serials.
export async function GET(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user?.emailAddresses?.[0]) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!DB_NAME) return NextResponse.json({ error: 'Database not found' }, { status: 404 });

    const { searchParams } = new URL(request.url);
    const warehouseId = searchParams.get('warehouseId');
    const productId = searchParams.get('productId');
    const assignedTo = searchParams.get('assignedTo');

    const client = await clientPromise;
    const db = client.db(DB_NAME);
    const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);

    const matchQuery: any = { status: 'Assigned' };
    if (warehouseId) { try { matchQuery.warehouseId = new ObjectId(warehouseId); } catch (_) { } }
    if (productId) { try { matchQuery.productId = new ObjectId(productId); } catch (_) { } }
    if (assignedTo) { try { matchQuery.assignedTo = new ObjectId(assignedTo); } catch (_) { } }

    // Group serials by (productId + assignedTo + warehouseId)
    const pipeline = [
      { $match: matchQuery },
      {
        $group: {
          _id: {
            productId: '$productId',
            assignedTo: '$assignedTo',
            warehouseId: '$warehouseId',
          },
          quantity: { $sum: 1 },
          serialNumbers: { $push: '$serialNumber' },
          serialIds: { $push: '$_id' },
          assignedDate: { $min: '$assignedDate' },
        }
      },
      {
        $project: {
          _id: 0,
          productId: '$_id.productId',
          assignedTo: '$_id.assignedTo',
          warehouseId: '$_id.warehouseId',
          quantity: 1,
          serialNumbers: 1,
          serialIds: 1,
          assignedDate: 1,
        }
      }
    ];

    const assignments = await serialsCollection.aggregate(pipeline).toArray();
    return NextResponse.json({ data: assignments });
  } catch (error) {
    console.error('Error fetching assignments from serials:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// ─── POST ──────────────────────────────────────────────────────────────────────
// Assign serials to an employee. All writes go to product serials only.
export async function POST(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user?.emailAddresses?.[0]) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!DB_NAME) return NextResponse.json({ error: 'Database not found' }, { status: 404 });

    const body = await request.json();
    const { warehouseId, productId, assignedTo, quantity, serialIds, notes, location } = body;

    if (!warehouseId || !productId || !assignedTo || !quantity) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db(DB_NAME);
    const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);

    const requestedQty = Number(quantity);
    if (requestedQty <= 0) {
      return NextResponse.json({ error: 'Quantity must be greater than 0' }, { status: 400 });
    }

    const now = new Date();
    let serialObjectIds: ObjectId[] = [];

    if (serialIds && Array.isArray(serialIds) && serialIds.length > 0) {
      serialObjectIds = serialIds.map((id: string) => new ObjectId(id));

      const available = await serialsCollection.find({
        _id: { $in: serialObjectIds },
        warehouseId: new ObjectId(warehouseId),
        status: 'In Stock',
      }).toArray();

      if (available.length !== serialObjectIds.length) {
        return NextResponse.json({
          error: `One or more selected serials are not available in this warehouse`
        }, { status: 400 });
      }
      if (available.length !== requestedQty) {
        return NextResponse.json({
          error: `Serial count does not match assignment quantity`
        }, { status: 400 });
      }
    } else {
      // Auto-pick
      const available = await serialsCollection.find({
        productId: new ObjectId(productId),
        warehouseId: new ObjectId(warehouseId),
        status: 'In Stock',
      }).limit(requestedQty).toArray();

      if (available.length < requestedQty) {
        return NextResponse.json({
          error: `Not enough available serials (${available.length} available, ${requestedQty} requested)`
        }, { status: 400 });
      }
      serialObjectIds = available.map(s => s._id);
    }

    // Update serials
    await serialsCollection.updateMany(
      { _id: { $in: serialObjectIds } },
      {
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
            action: 'assigned',
            timestamp: now,
            by: user.id,
            assignedTo: new ObjectId(assignedTo),
            ...(location ? { location } : {}),
            ...(notes ? { notes } : {}),
          }
        }
      } as any
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error assigning product serials:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// ─── PUT ───────────────────────────────────────────────────────────────────────
// Return serials from employee back to warehouse. All writes go to product serials.
export async function PUT(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user?.emailAddresses?.[0]) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!DB_NAME) return NextResponse.json({ error: 'Database not found' }, { status: 404 });

    const body = await request.json();
    const { warehouseId, productId, assignedTo, quantity, serialIds, notes, condition } = body;

    if (!warehouseId || !productId || !assignedTo || quantity === undefined) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const returnQty = Number(quantity);
    if (returnQty <= 0) {
      return NextResponse.json({ error: 'Return quantity must be greater than 0' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db(DB_NAME);
    const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);

    const now = new Date();
    let serialObjectIds: ObjectId[] = [];

    if (serialIds && Array.isArray(serialIds) && serialIds.length > 0) {
      serialObjectIds = serialIds.map((id: string) => new ObjectId(id));

      const assigned = await serialsCollection.find({
        _id: { $in: serialObjectIds },
        assignedTo: new ObjectId(assignedTo),
        status: 'Assigned',
      }).toArray();

      if (assigned.length !== serialObjectIds.length) {
        return NextResponse.json({
          error: `One or more serials are not assigned to this employee`
        }, { status: 400 });
      }
    } else {
      const assigned = await serialsCollection.find({
        productId: new ObjectId(productId),
        assignedTo: new ObjectId(assignedTo),
        status: 'Assigned',
      }).limit(returnQty).toArray();

      if (assigned.length < returnQty) {
        return NextResponse.json({
          error: `Not enough assigned serials to return`
        }, { status: 400 });
      }
      serialObjectIds = assigned.map(s => s._id);
    }

    await serialsCollection.updateMany(
      { _id: { $in: serialObjectIds } },
      {
        $set: {
          status: 'In Stock',
          ...(condition ? { condition } : {}),
          ...(notes ? { notes } : {}),
          updatedAt: now,
        },
        $unset: { assignedTo: '', assignedDate: '' },
        $push: {
          history: {
            action: 'returned',
            timestamp: now,
            by: user.id,
            ...(condition ? { condition } : {}),
            ...(notes ? { notes } : {}),
          }
        }
      } as any
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error returning product serials:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
