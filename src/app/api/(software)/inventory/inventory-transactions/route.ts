import { NextRequest, NextResponse } from 'next/server';
import clientPromise, { COLLECTIONS, DB_NAME } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { currentUser } from '@clerk/nextjs/server';

const COLLECTION_NAME = COLLECTIONS.INVENTORY_TRANSACTIONS;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const skip = (page - 1) * limit;
    const search = searchParams.get('search') || '';
    const type = searchParams.get('type') || '';

    const client = await clientPromise;
    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "User email not found" },
        { status: 400 }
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

    const query: any = {};
    if (type) {
      query.type = type;
    }
    if (search) {
      query.$or = [
        { type: { $regex: search, $options: 'i' } },
        { notes: { $regex: search, $options: 'i' } },
      ];
    }

    const [data, total] = await Promise.all([
      collection.find(query).skip(skip).limit(limit).sort({ transactionDate: -1 }).toArray(),
      collection.countDocuments(query),
    ]);

    return NextResponse.json({
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching inventory transactions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch inventory transactions' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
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

    body.productId = new ObjectId(body.productId);
    body.warehouseId = new ObjectId(body.warehouseId);
    if (body.createdBy) body.createdBy = new ObjectId(body.createdBy);
    if (body.referenceId) {
      body.referenceId = new ObjectId(body.referenceId);
    }

    body.transactionDate = new Date(body.transactionDate || new Date());
    body.createdAt = new Date();

    const result = await collection.insertOne(body);
    return NextResponse.json({ _id: result.insertedId, ...body }, { status: 201 });
  } catch (error) {
    console.error('Error creating inventory transaction:', error);
    return NextResponse.json(
      { error: 'Failed to create inventory transaction' },
      { status: 500 }
    );
  }
}
