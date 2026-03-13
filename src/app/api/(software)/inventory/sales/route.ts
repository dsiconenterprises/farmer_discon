import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import clientPromise, { DB_NAME, COLLECTIONS } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export async function GET(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const client = await clientPromise;
        if (!DB_NAME) {
            return NextResponse.json({ error: "Database not found" }, { status: 404 });
        }

        const db = client.db(DB_NAME);
        const posTransactionsCollection = db.collection(COLLECTIONS.INVENTORY_POS_TRANSACTIONS);
        const warehousesCollection = db.collection(COLLECTIONS.INVENTORY_WAREHOUSES);

        const { searchParams } = new URL(request.url);
        const page = parseInt(searchParams.get("page") || "1", 10);
        const limit = parseInt(searchParams.get("limit") || "10", 10);
        const search = searchParams.get("search") || "";
        const warehouseIdStr = searchParams.get("warehouseId");

        const skip = (page - 1) * limit;

        // Build query
        const query: any = {};

        if (warehouseIdStr && warehouseIdStr !== "all") {
            try {
                query.warehouseId = new ObjectId(warehouseIdStr);
            } catch (error) {
                // Ignore invalid ID formats for filtering
            }
        }

        if (search) {
            query.$or = [
                { customerName: { $regex: search, $options: "i" } },
                { customerPhone: { $regex: search, $options: "i" } },
                { soldBy: { $regex: search, $options: "i" } }
            ];
        }

        const totalTransactions = await posTransactionsCollection.countDocuments(query);
        const transactions = await posTransactionsCollection
            .find(query)
            .sort({ transactionDate: -1 })
            .skip(skip)
            .limit(limit)
            .toArray();

        // Populate Warehouse Names
        const warehouseIds = [...new Set(transactions.map(t => t.warehouseId ? String(t.warehouseId) : null).filter(Boolean))];
        let warehouseMap: Record<string, string> = {};

        if (warehouseIds.length > 0) {
            try {
                const objectIds = warehouseIds.map(id => new ObjectId(id as string));
                const warehousesDb = await warehousesCollection.find({ _id: { $in: objectIds } }).toArray();
                warehousesDb.forEach(w => {
                    warehouseMap[w._id.toString()] = w.name || "Unknown";
                });
            } catch (e) {
                console.error("Error populating warehouse names:", e);
            }
        }

        // Mapped results
        const mappedTransactions = transactions.map(t => ({
            ...t,
            warehouseName: warehouseMap[String(t.warehouseId)] || "Unknown Warehouse"
        }));

        return NextResponse.json({
            success: true,
            data: mappedTransactions,
            pagination: {
                total: totalTransactions,
                page,
                limit,
                totalPages: Math.ceil(totalTransactions / limit)
            }
        });
    } catch (error) {
        console.error("Sales API Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
