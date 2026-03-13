import { NextRequest, NextResponse } from 'next/server';
import clientPromise, { COLLECTIONS, DB_NAME } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { currentUser } from '@clerk/nextjs/server';

const COLLECTION_NAME = COLLECTIONS.INVENTORY_OWNERSHIPS;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const client = await clientPromise;
    const user = await currentUser()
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

    const ownership = await collection.findOne({ _id: new ObjectId(id) });
    
    if (!ownership) {
      return NextResponse.json({ error: 'Ownership not found' }, { status: 404 });
    }

    return NextResponse.json(ownership);
  } catch (error) {
    console.error('Error fetching ownership:', error);
    return NextResponse.json(
      { error: 'Failed to fetch ownership' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json();
    const client = await clientPromise;
    const user = await currentUser()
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

    body.updatedAt = new Date();
    delete body._id;
    delete body.createdAt;

    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: body }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Ownership not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating ownership:', error);
    return NextResponse.json(
      { error: 'Failed to update ownership' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const client = await clientPromise;
    const user = await currentUser()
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

    const result = await collection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Ownership not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting ownership:', error);
    return NextResponse.json(
      { error: 'Failed to delete ownership' },
      { status: 500 }
    );
  }
}
