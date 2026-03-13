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

        const { searchParams } = new URL(request.url);
        const phone = searchParams.get("phone");
        const search = searchParams.get("search") || "";
        const page = parseInt(searchParams.get("page") || "1");
        const limit = parseInt(searchParams.get("limit") || "10");
        const skip = (page - 1) * limit;

        const client = await clientPromise;
        if (!DB_NAME) {
            return NextResponse.json({ error: "Database not found" }, { status: 404 });
        }
        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTIONS.FARMERS);

        // If phone is provided, do an exact match lookup (for POS autocomplete)
        if (phone) {
            const farmer = await collection.findOne({ mobileNumber: phone });
            if (farmer) {
                return NextResponse.json({
                    ...farmer,
                    phone: farmer.mobileNumber, // Map for frontend
                    _id: farmer._id.toString(),
                });
            }
            return NextResponse.json(null);
        }

        // Otherwise, list with search and pagination
        const query: any = {};
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: "i" } },
                { mobileNumber: { $regex: search, $options: "i" } },
            ];
        }

        const [data, total] = await Promise.all([
            collection.find(query)
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            collection.countDocuments(query),
        ]);

        return NextResponse.json({
            data: data.map(f => ({
                ...f,
                phone: f.mobileNumber, // Map for frontend
                _id: f._id.toString(),
            })),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error: any) {
        console.error("Error fetching farmers as customers:", error);
        return NextResponse.json({ error: "Failed to fetch customers" }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, phone } = body;

    if (!name || !phone) {
        return NextResponse.json({ error: "Name and Phone are required" }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTIONS.FARMERS);

    // Upsert farmer record - but be careful not to overwrite complex registration data
    const result = await collection.findOneAndUpdate(
        { mobileNumber: phone },
        { 
            $set: { 
                name, 
                updatedAt: new Date(),
                updatedBy: user.emailAddresses[0].emailAddress
            },
            $setOnInsert: { 
                createdAt: new Date(), 
                createdBy: user.emailAddresses[0].emailAddress,
                purchases: [],
                // Default empty fields to avoid breaks in Farmer CRUD if possible
                fatherName: "",
                village: "",
                designation: "Member",
                caste: "Other",
                gender: "Other",
                mobileNumber: phone,
                landHolding: 0,
                khasraNo: "N/A",
                state: "Other",
                dateOfBirth: new Date(),
                dateOfMembership: new Date(),
            } as any
        },
        { upsert: true, returnDocument: 'after' }
    );

    if (result) {
        return NextResponse.json({
            ...result,
            phone: result.mobileNumber,
            _id: result._id.toString()
        });
    }
    
    return NextResponse.json({ error: "Failed to update farmer" }, { status: 500 });
  } catch (error) {
    console.error("Error updating farmer as customer:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
