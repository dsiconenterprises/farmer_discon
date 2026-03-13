import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@clerk/nextjs/server';
import clientPromise, { DB_NAME, COLLECTIONS } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user?.emailAddresses?.[0]?.emailAddress) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        if (!DB_NAME) return NextResponse.json({ error: "Database not found" }, { status: 404 });

        const client = await clientPromise;
        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);

        const { searchParams } = new URL(request.url);


        const employeeId = searchParams.get('employeeId');

        if (employeeId) {
            // Detail View: Group assigned serials by product
            const assignments = await collection.aggregate([
                {
                    $match: { assignedTo: new ObjectId(employeeId), status: 'Assigned' }
                },
                {
                    $group: {
                        _id: "$productId",
                        quantity: { $sum: 1 },
                        assignedDate: { $min: "$assignedDate" },
                    }
                },
                {
                    $lookup: {
                        from: COLLECTIONS.INVENTORY_PRODUCTS,
                        localField: "_id",
                        foreignField: "_id",
                        as: "product"
                    }
                },
                {
                    $unwind: { path: "$product", preserveNullAndEmptyArrays: true }
                },
                {
                    $project: {
                        _id: 1, // which is productId
                        quantity: 1,
                        assignedDate: 1,
                        productName: "$product.itemName",
                        sku: "$product.sku",
                        price: "$product.price",
                        productId: "$_id"
                    }
                }
            ]).toArray();

            return NextResponse.json({ data: assignments });

        } else {
            // Summary View: Aggregate assigned serials by Employee
            const summary = await collection.aggregate([
                {
                    $match: { status: 'Assigned', assignedTo: { $exists: true, $ne: null } }
                },
                {
                    $group: {
                        _id: "$assignedTo",
                        totalAssignedQty: { $sum: 1 },
                        uniqueProducts: { $addToSet: "$productId" },
                        // count unique product assignments instead of each serial
                    }
                },
                {
                    $lookup: {
                        from: COLLECTIONS.EMPLOYEES,
                        localField: "_id",
                        foreignField: "_id",
                        as: "employee"
                    }
                },
                {
                    $unwind: { path: "$employee", preserveNullAndEmptyArrays: true }
                },
                {
                    $project: {
                        employeeId: "$_id",
                        employeeName: "$employee.name",
                        employeeCode: "$employee.employeeId",
                        employeeEmail: "$employee.email",
                        totalAssignedQty: 1,
                        uniqueProductCount: { $size: "$uniqueProducts" },
                        assignmentCount: { $size: "$uniqueProducts" } // fallback to unique products assigned for UI
                    }
                },
                {
                    $sort: { employeeName: 1 }
                }
            ]).toArray();

            return NextResponse.json({ data: summary });
        }
    } catch (error) {
        console.error("Error fetching assignment analytics:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
