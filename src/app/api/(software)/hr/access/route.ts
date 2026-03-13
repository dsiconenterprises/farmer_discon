import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import clientPromise, { DB_NAME, COLLECTIONS } from "@/lib/mongodb";
import { AVAILABLE_ROUTES, type UserAccess } from "@/lib/access-control";

const COLLECTION_NAME = COLLECTIONS.SOFTWARE_ACCESS;

// GET - Fetch all access records or a specific user's access
export async function GET(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const client = await clientPromise;
    
    if (!DB_NAME) {
      return NextResponse.json({
        access: null,
      });
    }
    
    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    const { searchParams } = new URL(request.url);
    const email = searchParams.get("email");

    if (email) {
      // Get specific user's access
      const access = await collection.findOne<UserAccess>({ email: email.toLowerCase().trim() });
      return NextResponse.json({
        access: access
          ? {
              ...access,
              _id: access._id?.toString(),
            }
          : null,
      });
    } else {
      // Get all access records for the user's company
      const allAccess = await collection.find({}).toArray();
      return NextResponse.json({
        access: allAccess.map((acc) => ({
          ...acc,
          _id: acc._id.toString(),
        })),
      });
    }
  } catch (error) {
    console.error("Error fetching access:", error);
    return NextResponse.json(
      { error: "Failed to fetch access" },
      { status: 500 }
    );
  }
}

// POST - Create or update access for a user
export async function POST(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { email, routes } = body;

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    if (!Array.isArray(routes)) {
      return NextResponse.json(
        { error: "Routes must be an array" },
        { status: 400 }
      );
    }

    // Validate routes
    const validRoutes = routes.filter((route: string) =>
      AVAILABLE_ROUTES.includes(route as any)
    );

    const client = await clientPromise;
    
    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      );
    }
    
    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    // Check if access already exists
    const existingAccess = await collection.findOne({ email: email.toLowerCase().trim() });

    if (existingAccess) {
      // Update existing access
      const result = await collection.updateOne(
        { email: email.toLowerCase().trim() },
        {
          $set: {
            routes: validRoutes,
            updatedAt: new Date(),
          },
        }
      );

      const updatedAccess = await collection.findOne({ email: email.toLowerCase().trim() });
      return NextResponse.json({
        ...updatedAccess,
        _id: updatedAccess!._id.toString(),
      });
    } else {
      // Create new access (don't include _id, MongoDB will generate it)
      const newAccess = {
        email: email.toLowerCase().trim(),
        routes: validRoutes,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const result = await collection.insertOne(newAccess);
      const insertedAccess = await collection.findOne({
        _id: result.insertedId,
      });
      return NextResponse.json(
        {
          ...insertedAccess,
          _id: insertedAccess!._id.toString(),
        },
        { status: 201 }
      );
    }
  } catch (error) {
    console.error("Error creating/updating access:", error);
    return NextResponse.json(
      { error: "Failed to create/update access" },
      { status: 500 }
    );
  }
}

// DELETE - Remove access for a user
export async function DELETE(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const email = searchParams.get("email");

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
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

    const result = await collection.deleteOne({ email: email.toLowerCase().trim() });

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { error: "Access record not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Access removed successfully" });
  } catch (error) {
    console.error("Error deleting access:", error);
    return NextResponse.json(
      { error: "Failed to delete access" },
      { status: 500 }
    );
  }
}
