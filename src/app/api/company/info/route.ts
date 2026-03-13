import { NextRequest, NextResponse } from "next/server";
import clientPromise, {
  COLLECTIONS,
  DB_NAME,
} from "@/lib/mongodb";
import { currentUser } from "@clerk/nextjs/server";

const COLLECTION_NAME = COLLECTIONS.COMPANY_INFO;

// GET - Fetch company info
export async function GET(request: NextRequest) {
  try {
    const client = await clientPromise;
    const user = await currentUser();
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      );
    }
    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    // Get the company info document (there should only be one per company)
    const companyInfo = await collection.findOne({});

    if (!companyInfo) {
      // Return empty structure if no company info exists
      return NextResponse.json({
        data: null,
      });
    }

    return NextResponse.json({
      data: {
        ...companyInfo,
        _id: companyInfo._id.toString(),
      },
    });
  } catch (error) {
    console.error("Error fetching company info:", error);
    return NextResponse.json(
      { error: "Failed to fetch company info" },
      { status: 500 }
    );
  }
}

// PUT - Update or create company info
export async function PUT(request: NextRequest) {
  try {
    const client = await clientPromise;
    const user = await currentUser();
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      );
    }
    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    const body = await request.json();

    // Check if company info already exists
    const existing = await collection.findOne({});

    // Remove _id from body if present (MongoDB doesn't allow updating _id)
    const { _id, createdAt, ...bodyWithoutId } = body;

    const updateData = {
      ...bodyWithoutId,
      updatedAt: new Date(),
    };

    let result;
    if (existing) {
      // Update existing
      await collection.updateOne(
        { _id: existing._id },
        { $set: updateData }
      );
      const updated = await collection.findOne({ _id: existing._id });
      return NextResponse.json({
        success: true,
        data: {
          ...updated,
          _id: updated!._id.toString(),
        },
      });
    } else {
      // Create new
      const newData = {
        ...updateData,
        createdAt: new Date(),
      };
      result = await collection.insertOne(newData);
      const inserted = await collection.findOne({ _id: result.insertedId });
      return NextResponse.json({
        success: true,
        data: {
          ...inserted,
          _id: inserted!._id.toString(),
        },
      });
    }
  } catch (error) {
    console.error("Error updating company info:", error);
    return NextResponse.json(
      { error: "Failed to update company info" },
      { status: 500 }
    );
  }
}

