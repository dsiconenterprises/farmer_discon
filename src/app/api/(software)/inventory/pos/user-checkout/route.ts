import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import clientPromise, { DB_NAME, COLLECTIONS } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

// GET - Fetch products assigned to the logged-in user
export async function GET(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const email = user.emailAddresses[0].emailAddress;
        const client = await clientPromise;
        const db = client.db(DB_NAME);

        // 1. Find employee record by email
        const employee = await db.collection(COLLECTIONS.EMPLOYEES).findOne({
            email: { $regex: new RegExp(`^${email}$`, "i") }
        });

        if (!employee) {
            return NextResponse.json({ success: true, data: [] });
        }

        // 2. Aggregate assigned serials and join with product details
        const assignments = await db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS).aggregate([
            {
                $match: {
                    assignedTo: { $in: [employee._id, employee._id.toString()] },
                    status: "Assigned"
                }
            },
            {
                $group: {
                    _id: "$productId",
                    quantity: { $sum: 1 },
                    serialNumbers: { $push: "$serialNumber" },
                    serialIds: { $push: "$_id" },
                    warehouseId: { $first: "$warehouseId" }
                }
            },
            {
                $set: {
                    productId: {
                        $cond: {
                            if: { $eq: [{ $type: "$_id" }, "string"] },
                            then: { $toObjectId: "$_id" },
                            else: "$_id"
                        }
                    }
                }
            },
            {
                $lookup: {
                    from: COLLECTIONS.INVENTORY_PRODUCTS,
                    localField: "productId",
                    foreignField: "_id",
                    as: "productDetails"
                }
            },
            {
                $unwind: "$productDetails"
            },
            {
                $project: {
                    _id: 0,
                    productId: "$_id",
                    itemName: "$productDetails.itemName",
                    sku: "$productDetails.sku",
                    brand: "$productDetails.brand",
                    price: "$productDetails.price",
                    gstRate: "$productDetails.gstRate",
                    images: "$productDetails.images",
                    warehouseId: 1,
                    quantity: 1,
                    serialNumbers: 1,
                    serialIds: 1
                }
            }
        ]).toArray();

        return NextResponse.json({
            success: true,
            data: assignments
        });

    } catch (error) {
        console.error("Error fetching user assignments:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

// POST - Process Checkout for assigned products
export async function POST(request: NextRequest) {
    let session;
    try {
        const user = await currentUser();
        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const email = user.emailAddresses[0].emailAddress;
        const body = await request.json();
        const { items, totalAmount, customerName, customerPhone, type } = body;

        if (!items || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json({ error: "No items provided" }, { status: 400 });
        }

        const client = await clientPromise;
        if (!DB_NAME) {
            return NextResponse.json({ error: "Database not found" }, { status: 404 });
        }

        const db = client.db(DB_NAME);

        // Find employee
        const employee = await db.collection(COLLECTIONS.EMPLOYEES).findOne({
            email: { $regex: new RegExp(`^${email}$`, "i") }
        });

        if (!employee) {
            return NextResponse.json({ error: "Employee record not found" }, { status: 404 });
        }

        // Start Session for Transaction
        session = client.startSession();
        session.startTransaction();

        const productsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCTS);
        const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);
        const posTransactionsCollection = db.collection(COLLECTIONS.INVENTORY_POS_TRANSACTIONS);

        const results = [];
        const purchasedSerialsForReceipt = [];
        let primaryWarehouseId = null;

        try {
            for (const item of items) {
                const { productId, serialIds } = item;
                const quantity = serialIds?.length;

                if (!productId || !quantity || quantity <= 0) {
                    throw new Error(`Invalid item data for product ${productId}.`);
                }

                // 1. Verify Serials are assigned to this user and "Assigned"
                const serialObjectIds = serialIds.map((id: string) => new ObjectId(id));
                const verifySerials = await serialsCollection.find(
                    {
                        _id: { $in: serialObjectIds },
                        status: "Assigned",
                        assignedTo: { $in: [employee._id, employee._id.toString()] }
                    },
                    { session }
                ).toArray();

                if (verifySerials.length !== quantity) {
                    throw new Error(`One or more serials for product ${productId} are not assigned to you or already sold.`);
                }

                const warehouseId = verifySerials[0].warehouseId;
                if (!primaryWarehouseId) primaryWarehouseId = warehouseId;

                // 2. Mark serials as Sold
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
                                by: email,
                                customerName: customerName || null,
                                customerPhone: customerPhone || null,
                                warehouseId: warehouseId,
                                type: "USER_POS_SALE"
                            }
                        }
                    } as any,
                    { session }
                );

                // 3. Deduct from product stock array
                const product = await productsCollection.findOne({ _id: new ObjectId(productId) }, { session });
                if (product && product.stock) {
                    const stockEntry = product.stock.find((s: any) =>
                        s.warehouseId.toString() === warehouseId.toString()
                    );

                    if (stockEntry) {
                        await productsCollection.updateOne(
                            {
                                _id: new ObjectId(productId),
                                "stock.warehouseId": stockEntry.warehouseId
                            },
                            {
                                $inc: { "stock.$.quantity": -quantity }
                            },
                            { session }
                        );
                    }
                }

                purchasedSerialsForReceipt.push({
                    productId,
                    sku: product?.sku || null,
                    hsnCode: product?.hsnCode || null,
                    serialIds,
                    serialNumbers: verifySerials.map((vs) => (vs as any).serialNumber),
                    quantity,
                    productName: product?.itemName || productId,
                    price: Number(item.price) || product?.price || 0,
                    gstRate: product?.gstRate || 0,
                    gstAmount: ((Number(item.price) || product?.price || 0) * quantity * (product?.gstRate || 0)) / 100
                });

                results.push({ productId, serialIds, status: "checkout_complete" });
            }

            // Calculate Subtotal and Tax
            const subtotalAmount = purchasedSerialsForReceipt.reduce((sum, item) => sum + (item.price * item.quantity), 0);
            const totalTaxAmount = purchasedSerialsForReceipt.reduce((sum, item) => sum + item.gstAmount, 0);

            // 4. Create POS Sales Transaction Record
            const transactionRecord = {
                warehouseId: primaryWarehouseId ? new ObjectId(primaryWarehouseId) : null,
                items: purchasedSerialsForReceipt,
                subtotalAmount,
                taxAmount: totalTaxAmount,
                totalAmount: totalAmount || (subtotalAmount + totalTaxAmount),
                type: type || "USER_POS_SALE",
                customerName: customerName || null,
                customerPhone: customerPhone || null,
                soldBy: email,
                employeeId: employee._id,
                transactionDate: new Date(),
                createdAt: new Date(),
                updatedAt: new Date()
            };

            const txResult = await posTransactionsCollection.insertOne(transactionRecord, { session });

            // 5. Update/Create Farmer record with purchase history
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
                            updatedBy: email
                        },
                        $setOnInsert: { 
                            createdAt: new Date(),
                            createdBy: email,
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

            await session.commitTransaction();

            return NextResponse.json({
                success: true,
                message: "Checkout processed successfully",
                transactionId: txResult.insertedId,
                results
            });

        } catch (error: any) {
            await session.abortTransaction();
            console.error("Transaction Aborted:", error.message);
            return NextResponse.json({ error: error.message || "Checkout failed" }, { status: 400 });
        }

    } catch (error) {
        console.error("User POS Checkout Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    } finally {
        if (session) {
            await session.endSession();
        }
    }
}
