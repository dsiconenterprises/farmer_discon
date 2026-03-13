
import { NextRequest, NextResponse } from "next/server";
import clientPromise, {
    COLLECTIONS,
    DB_NAME,
} from "@/lib/mongodb";
import { currentUser } from "@clerk/nextjs/server";
import { ObjectId } from "mongodb";

const COLLECTION_NAME = COLLECTIONS.LOCATIONS;

export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const client = await clientPromise;
        const user = await currentUser();

        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json();
        const { name, address } = body;


        if (!DB_NAME) {
            return NextResponse.json(
                { error: "Company database not found" },
                { status: 404 }
            );
        }

        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        if (!ObjectId.isValid(id)) {
            return NextResponse.json(
                { error: "Invalid location ID" },
                { status: 400 }
            );
        }

        const updateData: any = {
            updatedAt: new Date(),
        };

        if (name) updateData.name = name;
        if (address !== undefined) updateData.address = address;

        const result = await collection.updateOne(
            { _id: new ObjectId(id) },
            { $set: updateData }
        );

        if (result.matchedCount === 0) {
            return NextResponse.json(
                { error: "Location not found" },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Location updated successfully",
        });
    } catch (error) {
        console.error("Error updating location:", error);
        return NextResponse.json(
            { error: "Failed to update location" },
            { status: 500 }
        );
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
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

        if (!ObjectId.isValid(id)) {
            return NextResponse.json(
                { error: "Invalid location ID" },
                { status: 400 }
            );
        }

        const result = await collection.deleteOne({ _id: new ObjectId(id) });

        if (result.deletedCount === 0) {
            return NextResponse.json(
                { error: "Location not found" },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Location deleted successfully",
        });
    } catch (error) {
        console.error("Error deleting location:", error);
        return NextResponse.json(
            { error: "Failed to delete location" },
            { status: 500 }
        );
    }
}
