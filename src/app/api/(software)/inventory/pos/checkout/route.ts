import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import clientPromise, { DB_NAME, COLLECTIONS } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

// POST - Process POS Checkout (Deduct Stock)
export async function POST(request: NextRequest) {
    let session;
    try {
        const user = await currentUser();
        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json();
        const { warehouseId, items, totalAmount, type, customerName, customerPhone } = body;

        if (!warehouseId || !items || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json({ error: "Invalid request data" }, { status: 400 });
        }

        const client = await clientPromise;
        if (!DB_NAME) {
            return NextResponse.json({ error: "Database not found" }, { status: 404 });
        }

        // Start Session for Transaction
        session = client.startSession();
        session.startTransaction();

        const db = client.db(DB_NAME);
        const productsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCTS);

        // Ensure collections exists or default to names
        const posTransactionsCollection = db.collection(COLLECTIONS.INVENTORY_POS_TRANSACTIONS);

        const results = [];
        const purchasedSerialsForReceipt = [];

        try {
            for (const item of items) {
                const { productId, serialIds } = item;
                const quantity = serialIds?.length;

                if (!productId || !quantity || quantity <= 0) {
                    throw new Error(`Invalid item data for product ${productId}. Ensure serials are selected.`);
                }

                // 1. Fetch product (pass session)
                const product = await productsCollection.findOne(
                    { _id: new ObjectId(productId) },
                    { session }
                );

                if (!product) {
                    throw new Error(`Product ${productId} not found`);
                }

                // 2. Find stock entry (Handle ObjectId/String mismatch)
                const stockEntry = product.stock?.find((s: any) =>
                    s.warehouseId.toString() === warehouseId.toString()
                );

                if (!stockEntry) {
                    throw new Error(`Product ${product.itemName || productId} not found in this warehouse`);
                }

                const dbWarehouseId = stockEntry.warehouseId;

                // 3. Atomic Update (pass session)
                const updateResult = await productsCollection.updateOne(
                    {
                        _id: new ObjectId(productId),
                        stock: {
                            $elemMatch: {
                                warehouseId: dbWarehouseId,
                                quantity: { $gte: quantity }
                            }
                        }
                    },
                    {
                        $inc: { "stock.$.quantity": -quantity }
                    },
                    { session }
                );

                if (updateResult.modifiedCount !== 1) {
                    throw new Error(`Insufficient stock for product ${product.itemName || productId}`);
                }

                // 4. Update Serial Numbers Status to 'Sold'
                const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);
                const serialObjectIds = serialIds.map((id: string) => new ObjectId(id));

                const verifySerials = await serialsCollection.find(
                    { _id: { $in: serialObjectIds }, status: "In Stock", warehouseId: new ObjectId(dbWarehouseId) },
                    { session }
                ).toArray();

                if (verifySerials.length !== quantity) {
                    throw new Error(`One or more serials for ${product.itemName} are invalid, sold, or not in this warehouse.`);
                }

                await serialsCollection.updateMany(
                    { _id: { $in: serialObjectIds } },
                    {
                        $set: {
                            status: "Sold",
                            soldAt: new Date(),
                            customerName: customerName || null,
                            customerPhone: customerPhone || null,
                            updatedAt: new Date()
                        },
                        $push: {
                            history: {
                                action: "Sold",
                                timestamp: new Date(),
                                by: user.emailAddresses[0].emailAddress,
                                customerName: customerName || null,
                                customerPhone: customerPhone || null,
                                warehouseId: dbWarehouseId,
                                type: "WAREHOUSE_POS_SALE"
                            }
                        }
                    } as any,
                    { session }
                );

                purchasedSerialsForReceipt.push({
                    productId,
                    sku: product.sku || null,
                    hsnCode: product.hsnCode || null,
                    serialIds,
                    serialNumbers: verifySerials.map((vs) => (vs as any).serialNumber),
                    quantity,
                    productName: product.itemName || productId,
                    price: Number(item.price) || product.price || 0,
                    gstRate: product.gstRate || 0,
                    gstAmount: ((Number(item.price) || product.price || 0) * quantity * (product.gstRate || 0)) / 100
                });

                results.push({ productId, serialIds, status: "checkout_complete" });
            }

            // Calculate Subtotal and Tax
            const subtotalAmount = purchasedSerialsForReceipt.reduce((sum, item) => sum + (item.price * item.quantity), 0);
            const totalTaxAmount = purchasedSerialsForReceipt.reduce((sum, item) => sum + item.gstAmount, 0);

            // 5. Create a unified POS Sales Transaction Record
            const transactionRecord = {
                warehouseId: new ObjectId(warehouseId),
                items: purchasedSerialsForReceipt,
                subtotalAmount,
                taxAmount: totalTaxAmount,
                totalAmount: totalAmount || (subtotalAmount + totalTaxAmount),
                type: type || "POS_SALE",
                customerName: customerName || null,
                customerPhone: customerPhone || null,
                soldBy: user.emailAddresses[0].emailAddress,
                transactionDate: new Date(),
                createdAt: new Date(),
                updatedAt: new Date()
            };

            const txResult = await posTransactionsCollection.insertOne(transactionRecord, { session });

            // 6. Update/Create Farmer record with purchase history
            if (customerPhone) {
                const farmersCollection = db.collection(COLLECTIONS.FARMERS);
                
                // Fetch the farmer first to see if they exist (to keep the name as is if requested)
                const existingFarmer = await farmersCollection.findOne({ mobileNumber: customerPhone }, { session });

                const purchaseEntry = {
                    transactionId: txResult.insertedId,
                    date: new Date(),
                    totalAmount: totalAmount || 0,
                    items: purchasedSerialsForReceipt.map(it => ({
                        sku: it.sku || it.productName,
                        productName: it.productName,
                        quantity: it.quantity,
                        serialNumbers: it.serialNumbers
                    }))
                };

                await farmersCollection.updateOne(
                    { mobileNumber: customerPhone },
                    { 
                        $set: { 
                            name: existingFarmer?.name || customerName || "Unknown",
                            updatedAt: new Date(),
                            updatedBy: user.emailAddresses[0].emailAddress
                        },
                        $setOnInsert: { 
                            createdAt: new Date(),
                            createdBy: user.emailAddresses[0].emailAddress,
                            // Default empty fields to avoid breaks in Farmer CRUD
                            fatherName: "",
                            village: "",
                            designation: "Member",
                            caste: "Other",
                            gender: "Other",
                            mobileNumber: customerPhone,
                            landHolding: 0,
                            khasraNo: "N/A",
                            state: "Other",
                            dateOfBirth: new Date(),
                            dateOfMembership: new Date(),
                        } as any,
                        $push: { purchases: purchaseEntry as any }
                    },
                    { upsert: true, session }
                );
            }

            // If loop completes, Commit
            await session.commitTransaction();

            return NextResponse.json({
                success: true,
                message: "Checkout processed successfully",
                transactionId: txResult.insertedId,
                results
            });

        } catch (error: any) {
            // If any error occurs, Abort Transaction
            await session.abortTransaction();
            console.error("Transaction Aborted:", error.message);

            return NextResponse.json({
                error: error.message || "Checkout failed",
                details: error.message
            }, { status: 400 });
        }

    } catch (error) {
        console.error("POS Checkout Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    } finally {
        if (session) {
            await session.endSession();
        }
    }
}
