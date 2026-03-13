import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@clerk/nextjs/server';
import clientPromise, { DB_NAME, COLLECTIONS } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

const COLLECTION_NAME = COLLECTIONS.INVENTORY_PRODUCTS;

// GET - List products with pagination
export async function GET(request: NextRequest) {
  try {
    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "User email not found" },
        { status: 400 }
      )
    }
    const userEmail = user.emailAddresses[0].emailAddress

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const skip = (page - 1) * limit;
    const search = searchParams.get('search') || '';
    const categoryId = searchParams.get('categoryId');
    const ownershipId = searchParams.get('ownershipId');
    const supplierId = searchParams.get('supplierId');
    const warehouseId = searchParams.get('warehouseId');
    const sortBy = searchParams.get('sortBy');

    const client = await clientPromise;

    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      )
    }

    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    // Build search query
    const query: any = {};
    if (search) {
      const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);
      const matchingSerials = await serialsCollection.find({
        serialNumber: { $regex: search, $options: 'i' }
      }).limit(50).toArray();

      const productIdsFromSerials = matchingSerials.map(s => s.productId);

      query.$or = [
        { itemName: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { _id: { $in: productIdsFromSerials } }
      ];
    }

    // Add filter conditions
    if (categoryId) {
      try {
        query.categoryId = new ObjectId(categoryId);
      } catch (e) {
        // Invalid ObjectId, skip this filter
      }
    }

    if (ownershipId) {
      try {
        query.current_ownership = new ObjectId(ownershipId);
      } catch (e) {
        // Invalid ObjectId, skip this filter
      }
    }

    if (supplierId) {
      try {
        query.supplierIds = { $in: [new ObjectId(supplierId)] };
      } catch (e) {
        // Invalid ObjectId, skip this filter
      }
    }

    if (warehouseId) {
      try {
        query['stock.warehouseId'] = new ObjectId(warehouseId);
      } catch (e) {
        // Invalid ObjectId, skip this filter
      }
    }

    // Build sort query
    let sortQuery: any = {};
    if (sortBy === 'price-asc') {
      sortQuery = { price: 1 };
    } else if (sortBy === 'price-desc') {
      sortQuery = { price: -1 };
    }

    const [data, total] = await Promise.all([
      collection.find(query).sort(sortQuery).skip(skip).limit(limit).toArray(),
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
    console.error('Error fetching products:', error);
    return NextResponse.json(
      { error: 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

// POST - Create new product
export async function POST(request: NextRequest) {
  try {
    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "User email not found" },
        { status: 400 }
      )
    }
    const userEmail = user.emailAddresses[0].emailAddress

    const body = await request.json();

    // Validate discount doesn't exceed maxDiscount
    if (body.maxDiscount !== undefined && body.discount !== undefined) {
      if (body.discount > body.maxDiscount) {
        return NextResponse.json(
          { error: `Discount (${body.discount}%) cannot exceed Max Discount (${body.maxDiscount}%)` },
          { status: 400 }
        );
      }
    }

    const client = await clientPromise;

    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      )
    }

    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    // Convert string IDs to ObjectIds
    if (body.categoryId) body.categoryId = new ObjectId(body.categoryId);
    if (body.supplierIds) {
      body.supplierIds = body.supplierIds.map((id: string) => new ObjectId(id));
    }
    if (body.current_ownership) body.current_ownership = new ObjectId(body.current_ownership);
    if (body.createdBy) body.createdBy = new ObjectId(body.createdBy);
    if (body.stock) {
      body.stock = body.stock.map((s: any) => ({
        ...s,
        warehouseId: new ObjectId(s.warehouseId),
        ...(s.supplierId && s.supplierId !== 'none' ? { supplierId: new ObjectId(s.supplierId) } : { supplierId: null }),
      }));
    }

    body.createdAt = new Date();
    body.updatedAt = new Date();

    const result = await collection.insertOne(body);

    // Auto-generate serial numbers for initial stock
    if (body.stock && Array.isArray(body.stock) && body.stock.length > 0) {
      const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);
      const newSerials: any[] = [];
      let globalIndex = 1;

      for (const stockItem of body.stock) {
        const qty = Number(stockItem.quantity) || 0;
        if (qty > 0) {
          for (let i = 0; i < qty; i++) {
            const paddedNumber = String(globalIndex).padStart(7, '0');
            const serialNumber = `${body.sku || 'SKU'}-${paddedNumber}`;

            newSerials.push({
              serialNumber,
              productId: result.insertedId,
              warehouseId: stockItem.warehouseId,
              supplierId: (stockItem.supplierId && stockItem.supplierId.toString() !== 'none')
                ? stockItem.supplierId
                : null,
              status: "In Stock",
              condition: "New",
              createdAt: new Date(),
              updatedAt: new Date(),
              createdBy: body.createdBy,
              history: [{
                action: "created",
                timestamp: new Date(),
                by: body.createdBy,
              }],
            });
            globalIndex++;
          }
        }
      }

      if (newSerials.length > 0) {
        // Insert in batches if very large, but standard creation is usually small to moderate.
        // For massive quantities like 999999, we might need a batch insert logic.
        // Let's implement basic chunking just in case.
        const chunkSize = 5000;
        for (let i = 0; i < newSerials.length; i += chunkSize) {
          const chunk = newSerials.slice(i, i + chunkSize);
          await serialsCollection.insertMany(chunk);
        }
      }
    }

    return NextResponse.json({ _id: result.insertedId, ...body }, { status: 201 });
  } catch (error) {
    console.error('Error creating product:', error);
    return NextResponse.json(
      { error: 'Failed to create product' },
      { status: 500 }
    );
  }
}
