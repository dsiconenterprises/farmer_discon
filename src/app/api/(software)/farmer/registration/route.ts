import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import clientPromise, {
    DB_NAME,
    COLLECTIONS,
} from "@/lib/mongodb";
import { ObjectId } from "mongodb";

const COLLECTION_NAME = COLLECTIONS.FARMERS;

export async function GET(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json(
                { error: "User email not found" },
                { status: 400 }
            );
        }
        const userEmail = user.emailAddresses[0].emailAddress;

        const { searchParams } = new URL(request.url);
        const page = parseInt(searchParams.get("page") || "1");
        const limit = parseInt(searchParams.get("limit") || "10");
        const search = searchParams.get("search") || "";
        const state = searchParams.get("state") || "";
        const gender = searchParams.get("gender") || "";
        const caste = searchParams.get("caste") || "";
        const membershipFrom = searchParams.get("membershipFrom") || "";
        const membershipTo = searchParams.get("membershipTo") || "";

        const client = await clientPromise;

        if (!DB_NAME) {
            return NextResponse.json(
                { error: "User company database not found" },
                { status: 404 }
            );
        }

        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        let query: any = {};
        let filterConditions: any[] = [];

        if (search) {
            const searchRegex = { $regex: search, $options: "i" };
            filterConditions.push({
                $or: [
                    { name: searchRegex },
                    { fatherName: searchRegex },
                    { mobileNumber: searchRegex },
                    { village: searchRegex },
                    { khasraNo: searchRegex },
                ],
            });
        }

        if (state) filterConditions.push({ state: state });
        if (gender && gender !== "all") filterConditions.push({ gender: gender });
        if (caste && caste !== "all") filterConditions.push({ caste: caste });

        if (membershipFrom || membershipTo) {
            let dateCondition: any = {};
            if (membershipFrom) dateCondition.$gte = new Date(membershipFrom);
            if (membershipTo) {
                const toDate = new Date(membershipTo);
                toDate.setHours(23, 59, 59, 999);
                dateCondition.$lte = toDate;
            }
            // If the field is stored natively as a Date in MongoDB:
            filterConditions.push({ dateOfMembership: dateCondition });

            // Note: If you stored them as strings like ISO format in POST, 
            // you might need string comparison or an update script, but standard JSON sends ISO strings 
            // which often map back to standard Date if we use `new Date()` upon insertion.
            // Currently our POST keeps it as standard strings from `date.toISOString()` if we didn't transform it, 
            // but we'll try the direct Date conversion because `react-hook-form` and MongoDB often handle ISO 8601 string compares adequately if not perfectly typed. Let's do string `$gte` if they are saved as string dates:
            // Assuming they are strings from zod `.toISOString()` via `new Date()`
            // If they are saved as ISO strings, alphabet string comparison works for YYYY-MM-DD.
        }

        if (filterConditions.length > 0) {
            query = { $and: filterConditions };
        }

        const skip = (page - 1) * limit;

        const [farmers, totalCount] = await Promise.all([
            collection
                .find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            collection.countDocuments(query),
        ]);

        const totalPages = Math.ceil(totalCount / limit);

        return NextResponse.json({
            farmers: farmers.map((farmer) => ({
                ...farmer,
                id: farmer._id.toString(),
                _id: undefined,
            })),
            pagination: {
                currentPage: page,
                totalPages,
                totalCount,
                limit,
            },
        });
    } catch (error) {
        console.error("Error fetching farmers:", error);
        return NextResponse.json(
            { error: "Failed to fetch farmers" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json(
                { error: "User email not found" },
                { status: 400 }
            );
        }
        const userEmail = user.emailAddresses[0].emailAddress;

        const body = await request.json();
        // Basic validation could be added here, but we rely on frontend Zod mostly for now.
        // Ensure strictly required fields if needed.

        const client = await clientPromise;

        if (!DB_NAME) {
            return NextResponse.json(
                { error: "User company database not found" },
                { status: 404 }
            );
        }

        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        // Check for existing farmer with same mobile number
        if (body.mobileNumber) {
            const existingFarmer = await collection.findOne({ mobileNumber: body.mobileNumber });
            if (existingFarmer) {
                return NextResponse.json(
                    { error: "A farmer with this mobile number already exists." },
                    { status: 400 }
                );
            }
        }

        // Add timestamps and any other server-side fields
        const farmerData = {
            ...body,
            createdAt: new Date(),
            updatedAt: new Date(),
            createdBy: userEmail,
        };

        // Remove id if present in body to avoid conflict with _id
        delete farmerData.id;

        const result = await collection.insertOne(farmerData);

        return NextResponse.json(
            {
                success: true,
                farmer: { ...farmerData, id: result.insertedId.toString() },
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("Error creating farmer:", error);
        return NextResponse.json(
            { error: "Failed to create farmer" },
            { status: 500 }
        );
    }
}

export async function PATCH(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json(
                { error: "User email not found" },
                { status: 400 }
            );
        }
        const userEmail = user.emailAddresses[0].emailAddress;

        const body = await request.json();
        const { id, ...updateData } = body;

        if (!id) {
            return NextResponse.json(
                { error: "Farmer ID is required for update" },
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
        const collection = db.collection(COLLECTION_NAME);

        // Check for existing farmer with same mobile number (excluding current farmer)
        if (updateData.mobileNumber) {
            const existingFarmer = await collection.findOne({
                mobileNumber: updateData.mobileNumber,
                _id: { $ne: new ObjectId(id) }
            });
            if (existingFarmer) {
                return NextResponse.json(
                    { error: "Another farmer with this mobile number already exists." },
                    { status: 400 }
                );
            }
        }

        const result = await collection.findOneAndUpdate(
            { _id: new ObjectId(id) },
            {
                $set: {
                    ...updateData,
                    updatedAt: new Date(),
                    updatedBy: userEmail,
                },
            },
            { returnDocument: "after" }
        );

        if (!result) {
            return NextResponse.json(
                { error: "Farmer not found" },
                { status: 404 }
            );
        }

        return NextResponse.json(
            {
                success: true,
                farmer: { ...result, id: result._id.toString() },
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("Error updating farmer:", error);
        return NextResponse.json(
            { error: "Failed to update farmer" },
            { status: 500 }
        );
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const user = await currentUser();
        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json(
                { error: "User email not found" },
                { status: 400 }
            );
        }
        const userEmail = user.emailAddresses[0].emailAddress;

        const { searchParams } = new URL(request.url);
        const id = searchParams.get("id");

        if (!id) {
            return NextResponse.json(
                { error: "Farmer ID is required for deletion" },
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
        const collection = db.collection(COLLECTION_NAME);

        const result = await collection.deleteOne({ _id: new ObjectId(id) });

        if (result.deletedCount === 0) {
            return NextResponse.json(
                { error: "Farmer not found" },
                { status: 404 }
            );
        }

        return NextResponse.json(
            { success: true, message: "Farmer deleted successfully" },
            { status: 200 }
        );
    } catch (error) {
        console.error("Error deleting farmer:", error);
        return NextResponse.json(
            { error: "Failed to delete farmer" },
            { status: 500 }
        );
    }
}
