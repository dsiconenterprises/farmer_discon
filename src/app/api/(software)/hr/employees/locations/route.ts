
import { NextRequest, NextResponse } from "next/server";
import clientPromise, {
    COLLECTIONS,
    DB_NAME,
} from "@/lib/mongodb";
import { currentUser } from "@clerk/nextjs/server";

const COLLECTION_NAME = COLLECTIONS.LOCATIONS;

export async function GET(request: NextRequest) {
    try {
        const client = await clientPromise;
        const user = await currentUser();

        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        if (!DB_NAME) {
            return NextResponse.json(
                { error: "Company database not found" },
                { status: 404 }
            );
        }

        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        const locations = await collection.find({}).sort({ createdAt: -1 }).toArray();

        return NextResponse.json({
            locations: locations.map((loc) => ({
                ...loc,
                _id: loc._id.toString(),
            })),
        });
    } catch (error) {
        console.error("Error fetching locations:", error);
        return NextResponse.json(
            { error: "Failed to fetch locations" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const client = await clientPromise;
        const user = await currentUser();

        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const userEmail = user.emailAddresses[0].emailAddress;

        if (!DB_NAME) {
            return NextResponse.json(
                { error: "Company database not found" },
                { status: 404 }
            );
        }

        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        const body = await request.json();
        const { name, address } = body;

        if (!name) {
            return NextResponse.json(
                { error: "Location name is required" },
                { status: 400 }
            );
        }

        const newLocation = {
            name,
            address: address || "",
            createdBy: userEmail,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        const result = await collection.insertOne(newLocation);

        return NextResponse.json({
            success: true,
            location: {
                ...newLocation,
                _id: result.insertedId.toString(),
            },
        });
    } catch (error) {
        console.error("Error creating location:", error);
        return NextResponse.json(
            { error: "Failed to create location" },
            { status: 500 }
        );
    }
}
