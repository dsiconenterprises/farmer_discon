import { NextRequest, NextResponse } from 'next/server';
import clientPromise, { COLLECTIONS, DB_NAME } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { currentUser } from '@clerk/nextjs/server';

const COLLECTION_NAME = COLLECTIONS.INVENTORY_TRANSACTIONS;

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

    const transaction = await collection.findOne({ _id: new ObjectId(id) });
    
    if (!transaction) {
      return NextResponse.json({ error: 'Inventory transaction not found' }, { status: 404 });
    }

    return NextResponse.json(transaction);
  } catch (error) {
    console.error('Error fetching inventory transaction:', error);
    return NextResponse.json(
      { error: 'Failed to fetch inventory transaction' },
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

    if (body.productId) body.productId = new ObjectId(body.productId);
    if (body.warehouseId) body.warehouseId = new ObjectId(body.warehouseId);
    if (body.referenceId) body.referenceId = new ObjectId(body.referenceId);

    delete body._id;
    delete body.createdAt;
    delete body.createdBy;

    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: body }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Inventory transaction not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating inventory transaction:', error);
    return NextResponse.json(
      { error: 'Failed to update inventory transaction' },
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
      return NextResponse.json({ error: 'Inventory transaction not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting inventory transaction:', error);
    return NextResponse.json(
      { error: 'Failed to delete inventory transaction' },
      { status: 500 }
    );
  }
}
