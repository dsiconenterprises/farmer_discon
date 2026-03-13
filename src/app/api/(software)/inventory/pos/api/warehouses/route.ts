
import { NextRequest, NextResponse } from "next/server";
import clientPromise, { DB_NAME, COLLECTIONS } from "@/lib/mongodb";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const email = searchParams.get("email");

        if (!email) {
            return NextResponse.json({ error: "Email is required to identify company" }, { status: 400 });
        }

        if (!DB_NAME) {
            return NextResponse.json({ error: "Company database not found" }, { status: 404 });
        }

        const client = await clientPromise;
        const db = client.db(DB_NAME);
        const warehouses = await db.collection(COLLECTIONS.INVENTORY_WAREHOUSES).find({}).toArray();

        return NextResponse.json({
            success: true,
            data: warehouses
        });

    } catch (error) {
        console.error("Error fetching warehouses:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
