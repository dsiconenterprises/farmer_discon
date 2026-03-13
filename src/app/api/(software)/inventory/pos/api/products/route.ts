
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

        // Construct stock query conditions for both String and ObjectId
        const warehouseConditions: any[] = [{ warehouseId: warehouseId }];
        if (ObjectId.isValid(warehouseId)) {
            warehouseConditions.push({ warehouseId: new ObjectId(warehouseId) });
        }

        const products = await db.collection(COLLECTIONS.INVENTORY_PRODUCTS).find({
            stock: {
                $elemMatch: {
                    $or: warehouseConditions
                }
            }
        }).toArray();

        return NextResponse.json({
            success: true,
            data: products
        });

    } catch (error) {
        console.error("Error fetching products:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
