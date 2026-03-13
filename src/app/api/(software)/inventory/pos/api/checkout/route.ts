
import { NextRequest, NextResponse } from "next/server";
import clientPromise, { DB_NAME, COLLECTIONS } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export async function POST(request: NextRequest) {
    let session;
    try {
        const body = await request.json();
        const { email, warehouseId, items } = body;

        // Validation
        if (!email) {
            return NextResponse.json({ error: "Email is required" }, { status: 400 });
        }
        if (!warehouseId || !items || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json({ error: "Invalid request data. Requires warehouseId and items array." }, { status: 400 });
        }

        if (!DB_NAME) {
            return NextResponse.json({ error: "Company database not found" }, { status: 404 });
        }

        const client = await clientPromise;
        const db = client.db(DB_NAME);

        // Check if the user is an employee with assigned stock
        let employeeId = null;
        if (email) {
            const employee = await db.collection(COLLECTIONS.EMPLOYEES).findOne({ email: { $regex: new RegExp(`^${email}$`, "i") } });
            if (employee) {
                employeeId = employee._id;
            }
        }

        // Start Session for Strict Transaction
        session = client.startSession();
        session.startTransaction();

        const productsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCTS);
        const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);

        const results = [];

        try {
            for (const item of items) {
                const { productId, quantity } = item;

                if (!productId || !quantity || quantity <= 0) {
                    throw new Error(`Invalid item data for product ${productId}`);
                }

                // --- 1. Deduct from Assignment (if applicable) ---
                if (employeeId) {
                    // Get 'quantity' number of assigned serials to mark as sold
                    const wIdObj = new ObjectId(warehouseId);
                    const pIdObj = new ObjectId(productId);

                    const serialsToSell = await serialsCollection.find(
                        {
                            productId: pIdObj,
                            warehouseId: wIdObj,
                            assignedTo: employeeId,
                            status: "Assigned"
                        },
                        { session }
                    ).limit(quantity).toArray();

                    if (serialsToSell.length < quantity) {
                        throw new Error(`Insufficient *ASSIGNED* stock for product ${productId}. You have ${serialsToSell.length}, tried to sell ${quantity}.`);
                    }

                    const serialIdsToSell = serialsToSell.map(s => s._id);

                    await serialsCollection.updateMany(
                        { _id: { $in: serialIdsToSell } },
                        {
                            $set: { status: "Sold", updatedAt: new Date() },
                            $unset: { assignedTo: "", assignedDate: "" },
                            $push: {
                                history: {
                                    action: "sold",
                                    timestamp: new Date(),
                                    by: employeeId.toString()
                                }
                            } as any
                        },
                        { session }
                    );
                }



                // --- 2. Deduct from Master Inventory (Global Stock) ---
                // Fetch product (pass session)
                const product = await productsCollection.findOne(
                    { _id: new ObjectId(productId) },
                    { session }
                );

                if (!product) {
                    throw new Error(`Product ${productId} not found`);
                }

                // Update Master Stock
                const updateResult = await productsCollection.updateOne(
                    {
                        _id: new ObjectId(productId),
                        stock: {
                            $elemMatch: {
                                warehouseId: { $in: [warehouseId, warehouseId.toString()] }, // Flexible match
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
                    throw new Error(`Insufficient *WAREHOUSE* stock for product ${product.itemName || productId}`);
                }

                results.push({ productId, status: "deducted" });
            }

            // If loop completes, Commit
            await session.commitTransaction();

            return NextResponse.json({
                success: true,
                message: "Checkout processed successfully",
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

function numberClientId(n: any) { return Number(n); }
