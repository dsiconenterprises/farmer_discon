import { NextRequest, NextResponse } from "next/server";
import clientPromise, { DB_NAME, COLLECTIONS } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const email = searchParams.get("email");
        const warehouseId = searchParams.get("warehouseId");

        if (!email) {
            return NextResponse.json({ error: "Email is required to identify company" }, { status: 400 });
        }
        if (!warehouseId) {
            return NextResponse.json({ error: "Warehouse ID is required" }, { status: 400 });
        }

        if (!DB_NAME) {
            return NextResponse.json({ error: "Company database not found" }, { status: 404 });
        }

        const client = await clientPromise;
        const db = client.db(DB_NAME);

        const employee = await db.collection(COLLECTIONS.EMPLOYEES).findOne({ email: { $regex: new RegExp(`^${email}$`, "i") } });

        if (!employee) {
            return NextResponse.json({ success: true, data: [] });
        }

        let warehouseObjectId;
        try {
            warehouseObjectId = new ObjectId(warehouseId);
        } catch (e) {
            warehouseObjectId = warehouseId;
        }

        const assignments = await db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS).aggregate([
            {
                $match: {
                    warehouseId: { $in: [warehouseId, warehouseObjectId] },
                    assignedTo: { $in: [employee._id, employee._id.toString()] },
                    status: "Assigned"
                }
            },
            {
                $group: {
                    _id: "$productId",
                    quantity: { $sum: 1 },
                    productId: { $first: "$productId" },
                    assignedTo: { $first: "$assignedTo" },
                    warehouseId: { $first: "$warehouseId" }
                }
            },
            {
                $project: {
                    _id: 0,
                    productId: 1,
                    assignedTo: 1,
                    warehouseId: 1,
                    quantity: 1
                }
            }
        ]).toArray();

        return NextResponse.json({
            success: true,
            data: assignments
        });

    } catch (error) {
        console.error("Error fetching assignments:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
