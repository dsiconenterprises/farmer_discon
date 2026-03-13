import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@clerk/nextjs/server';
import clientPromise, { DB_NAME, COLLECTIONS } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { del as blobDel } from '@vercel/blob';

const COLLECTION_NAME = COLLECTIONS.INVENTORY_PRODUCTS;

// GET - Get single product
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id } = await params
    const client = await clientPromise;

    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      )
    }

    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    const product = await collection.findOne({ _id: new ObjectId(id) });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error('Error fetching product:', error);
    return NextResponse.json(
      { error: 'Failed to fetch product' },
      { status: 500 }
    );
  }
}

// PUT - Update product
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await currentUser()
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { id } = await params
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

    const existingProduct = await collection.findOne({ _id: new ObjectId(id) });
    if (!existingProduct) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    // Convert string IDs to ObjectIds
    if (body.categoryId) body.categoryId = new ObjectId(body.categoryId);
    if (body.supplierIds) {
      body.supplierIds = body.supplierIds.map((id: string) => new ObjectId(id));
    }
    if (body.current_ownership) body.current_ownership = new ObjectId(body.current_ownership);
    if (body.updatedBy) body.updatedBy = new ObjectId(body.updatedBy);
    if (body.stock) {
      body.stock = body.stock.map((s: any) => ({
        ...s,
        warehouseId: new ObjectId(s.warehouseId),
        ...(s.supplierId && s.supplierId !== 'none' ? { supplierId: new ObjectId(s.supplierId) } : { supplierId: null }),
      }));
    }

    body.updatedAt = new Date();
    delete body._id;
    delete body.createdAt;
    delete body.createdBy;

    // Detect stock additions and generate serials
    if (body.stock && Array.isArray(body.stock)) {
      const serialsCollection = db.collection(COLLECTIONS.INVENTORY_PRODUCT_SERIALS);
      const currentCount = await serialsCollection.countDocuments({ productId: new ObjectId(id) });
      let globalIndex = currentCount + 1;
      const newSerials: any[] = [];
      const existingStock = existingProduct.stock || [];

      for (const newStock of body.stock) {
        const existingStockItem = existingStock.find((s: any) => s.warehouseId?.toString() === newStock.warehouseId?.toString());
        const oldQty = existingStockItem ? (Number(existingStockItem.quantity) || 0) : 0;
        const newQty = Number(newStock.quantity) || 0;

        if (newQty > oldQty) {
          const diff = newQty - oldQty;
          for (let i = 0; i < diff; i++) {
            const paddedNumber = String(globalIndex).padStart(7, '0');
            const serialNumber = `${body.sku || existingProduct.sku || 'SKU'}-${paddedNumber}`;

            newSerials.push({
              serialNumber,
              productId: new ObjectId(id),
              warehouseId: new ObjectId(newStock.warehouseId),
              supplierId: (newStock.supplierId && newStock.supplierId.toString() !== 'none')
                ? new ObjectId(newStock.supplierId)
                : null,
              status: "In Stock",
              condition: "New",
              createdAt: new Date(),
              updatedAt: new Date(),
              createdBy: body.updatedBy ? new ObjectId(body.updatedBy) : existingProduct.createdBy,
              history: [{
                action: "created",
                timestamp: new Date(),
                by: body.updatedBy ? new ObjectId(body.updatedBy) : existingProduct.createdBy,
              }],
            });
            globalIndex++;
          }
        }
      }

      if (newSerials.length > 0) {
        const chunkSize = 5000;
        for (let i = 0; i < newSerials.length; i += chunkSize) {
          const chunk = newSerials.slice(i, i + chunkSize);
          await serialsCollection.insertMany(chunk);
        }
      }
    }

    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: body }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating product:', error);
    return NextResponse.json(
      { error: 'Failed to update product' },
      { status: 500 }
    );
  }
}

