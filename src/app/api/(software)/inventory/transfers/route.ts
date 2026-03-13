import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@clerk/nextjs/server';
import clientPromise, { DB_NAME, COLLECTIONS } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export async function POST(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 400 }
            );
        }

        const body = await request.json();
        const { sourceWarehouseId, targetWarehouseId, items } = body;

        if (!sourceWarehouseId || !targetWarehouseId || !items || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json(
                { error: "Invalid transfer data" },
                { status: 400 }
            );
        }

        const client = await clientPromise;

        if (!DB_NAME) {
            return NextResponse.json(
                { error: "User company database not found" },
                { status: 404 }
            );
        }

        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTIONS.INVENTORY_PRODUCTS);
        const session = client.startSession();

        let successCount = 0;
        const errors: string[] = [];

        try {
            await session.withTransaction(async () => {
                for (const item of items) {
                    const productId = new ObjectId(item.productId);
                    const quantity = Number(item.quantity);
                    const sWarehouseId = new ObjectId(sourceWarehouseId);
                    const tWarehouseId = new ObjectId(targetWarehouseId);

                    // 1. Check Source Stock
                    const product = await collection.findOne(
                        {
                            _id: productId,
                            "stock.warehouseId": sWarehouseId
                        },
                        { session }
                    );

                    if (!product) {
                        throw new Error(`Product ${item.productId} not found in source warehouse`);
                    }

                    const sourceStock = product.stock?.find((s: any) => s.warehouseId.toString() === sWarehouseId.toString());

                    if (!sourceStock || sourceStock.quantity < quantity) {
                        throw new Error(`Insufficient stock for product ${item.productId}`);
                    }

                    // 2. Deduct from Source
                    await collection.updateOne(
                        { _id: productId, "stock.warehouseId": sWarehouseId },
                        { $inc: { "stock.$.quantity": -quantity } },
                        { session }
                    );

                    // 3. Add to Target
                    // Check if target warehouse entry exists
                    const targetStockExists = await collection.findOne(
                        { _id: productId, "stock.warehouseId": tWarehouseId },
                        { session }
                    );

                    if (targetStockExists) {
                        await collection.updateOne(
                            { _id: productId, "stock.warehouseId": tWarehouseId },
                            { $inc: { "stock.$.quantity": quantity } },
                            { session }
                        );
                    } else {
                        await collection.updateOne(
                            { _id: productId },
                            {
                                $push: {
                                    stock: {
                                        warehouseId: tWarehouseId,
                                        quantity: quantity,
                                        status: "In Stock" // Default status
                                    }
                                } as any
                            },
                            { session }
                        );
                    }

                    // 4. Update Product Serials
                    const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);

                    let serialsToTransfer = [];

                    if (item.serialIds && Array.isArray(item.serialIds) && item.serialIds.length > 0) {
                        // Validate provided serial IDs belong to source warehouse
                        const serialIds = item.serialIds.map((id: string) => new ObjectId(id));
                        const availableSerials = await serialsCollection.find(
                            { _id: { $in: serialIds }, warehouseId: sWarehouseId, status: "In Stock" },
                            { session }
                        ).toArray();

                        if (availableSerials.length !== serialIds.length) {
                            throw new Error(`One or more specific serials for product ${item.productId} are not available in source warehouse`);
                        }
                        if (availableSerials.length !== quantity) {
                            throw new Error(`Provided serial count does not match transfer quantity for product ${item.productId}`);
                        }
                        serialsToTransfer = serialIds;
                    } else {
                        // Auto-pick serials based on quantity
                        const availableSerials = await serialsCollection.find(
                            { productId: productId, warehouseId: sWarehouseId, status: "In Stock" },
                            { session }
                        ).limit(quantity).toArray();

                        if (availableSerials.length < quantity) {
                            throw new Error(`Not enough available serials for product ${item.productId} in source warehouse to fulfill quantity`);
                        }
                        serialsToTransfer = availableSerials.map(s => s._id);
                    }

                    if (serialsToTransfer.length > 0) {
                        await serialsCollection.updateMany(
                            { _id: { $in: serialsToTransfer } },
                            {
                                $set: {
                                    warehouseId: tWarehouseId,
                                    updatedAt: new Date(),
                                    // Optionally append transfer history here if needed
                                }
                            },
                            { session }
                        );
                    }

                    successCount++;
                }
            });
        } catch (e: any) {
            console.error("Transaction aborted:", e);
            return NextResponse.json(
                { error: e.message || "Transaction failed" },
                { status: 400 }
            );
        } finally {
            await session.endSession();
        }

        return NextResponse.json({
            success: true,
            message: `Successfully transferred ${successCount} items`,
            transferredCount: successCount
        });

    } catch (error) {
        console.error('Error transferring stock:', error);
        return NextResponse.json(
            { error: 'Failed to process transfer' },
            { status: 500 }
        );
    }
}
