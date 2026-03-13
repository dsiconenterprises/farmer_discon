import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import clientPromise, { DB_NAME, COLLECTIONS } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

const COLLECTION_NAME = COLLECTIONS.INVENTORY_INVOICES;
const PRODUCTS_COLLECTION = COLLECTIONS.INVENTORY_PRODUCTS;

// GET - list invoices with pagination
export async function GET(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses?.length) {
      return NextResponse.json({ error: "User email not found" }, { status: 400 });
    }
    const userEmail = user.emailAddresses[0].emailAddress;
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const search = (searchParams.get("search") || "").trim();
    const skip = (page - 1) * limit;

    const client = await clientPromise;
    if (!DB_NAME) {
      return NextResponse.json({ error: "User company database not found" }, { status: 404 });
    }
    const db = client.db(DB_NAME);
    const invoices = db.collection(COLLECTION_NAME);

    const query: any = {};
    if (search) {
      query.$or = [
        { number: { $regex: search, $options: "i" } },
        { "billTo.company": { $regex: search, $options: "i" } },
        { "billTo.name": { $regex: search, $options: "i" } },
      ];
    }

    const [data, total] = await Promise.all([
      invoices.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      invoices.countDocuments(query),
    ]);

    return NextResponse.json({
      data: data.map((d) => ({ ...d, _id: d._id.toString() })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching invoices:", error);
    return NextResponse.json({ error: "Failed to fetch invoices" }, { status: 500 });
  }
}

// POST - create invoice and decrement product stock
export async function POST(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses?.length) {
      return NextResponse.json({ error: "User email not found" }, { status: 400 });
    }
    const userEmail = user.emailAddresses[0].emailAddress;
    const body = await request.json();

    const { number, invoiceDate, dueDate, billTo, items, notes, terms } = body;
    if (!billTo?.company || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Bill to company and at least one line item are required" },
        { status: 400 }
      );
    }

    const client = await clientPromise;
    if (!DB_NAME) {
      return NextResponse.json({ error: "User company database not found" }, { status: 404 });
    }
    const db = client.db(DB_NAME);
    const invoicesCol = db.collection(COLLECTION_NAME);
    const productsCol = db.collection(PRODUCTS_COLLECTION);

    // Load products referenced and validate stock
    const productIds = items
      .map((it: any) => it.productId)
      .filter(Boolean)
      .map((id: string) => new ObjectId(id));
    const products = await productsCol
      .find({ _id: { $in: productIds } })
      .project({ stock: 1, price: 1, itemName: 1, sku: 1, gstRate: 1 })
      .toArray();
    const productMap = new Map<string, any>();
    products.forEach((p) => productMap.set(p._id.toString(), p));

    for (const it of items) {
      const pid = it.productId;
      const qty = Number(it.quantity) || 0;
      if (!pid || qty <= 0) {
        return NextResponse.json({ error: "Each item needs productId and quantity" }, { status: 400 });
      }
      const prod = productMap.get(pid);
      if (!prod) {
        return NextResponse.json({ error: `Product not found: ${pid}` }, { status: 400 });
      }
      const available =
        Array.isArray(prod.stock) && prod.stock.length
          ? prod.stock.reduce((sum: number, s: any) => sum + (s.quantity || 0), 0)
          : 0;
      if (available < qty) {
        return NextResponse.json(
          { error: `Insufficient stock for product ${prod.itemName || pid}` },
          { status: 400 }
        );
      }
    }

    // Decrement stock per product (first-fit through stock array)
    for (const it of items) {
      const pid = it.productId;
      const qtyNeeded = Number(it.quantity) || 0;
      const prod = productMap.get(pid);
      let remaining = qtyNeeded;
      const nextStock =
        Array.isArray(prod.stock) && prod.stock.length
          ? prod.stock.map((s: any) => ({ ...s, quantity: s.quantity || 0 }))
          : [];
      for (let i = 0; i < nextStock.length && remaining > 0; i++) {
        const take = Math.min(nextStock[i].quantity, remaining);
        nextStock[i].quantity -= take;
        remaining -= take;
      }
      await productsCol.updateOne(
        { _id: new ObjectId(pid) },
        { $set: { stock: nextStock, updatedAt: new Date() } }
      );
    }

    // Compute totals
    const computedItems = items.map((it: any) => {
      const prod = productMap.get(it.productId);
      const rate = Number(it.rate ?? prod?.price ?? 0);
      const qty = Number(it.quantity) || 0;
      const sgst = Number(it.sgst ?? (prod?.gstRate ? prod.gstRate / 2 : 0)) || 0;
      const cgst = Number(it.cgst ?? (prod?.gstRate ? prod.gstRate / 2 : 0)) || 0;
      const cess = Number(it.cess) || 0;
      const amount = rate * qty;
      const tax =
        amount * (sgst / 100) + amount * (cgst / 100) + amount * (cess / 100);
      return {
        productId: it.productId,
        productName: it.productName || prod?.itemName || "",
        sku: prod?.sku || "",
        quantity: qty,
        rate,
        sgst,
        cgst,
        cess,
        amount,
        tax,
        lineTotal: amount + tax,
      };
    });

    const subtotal = computedItems.reduce((s, it) => s + it.amount, 0);
    const totalSgst = computedItems.reduce((s, it) => s + (it.amount * it.sgst) / 100, 0);
    const totalCgst = computedItems.reduce((s, it) => s + (it.amount * it.cgst) / 100, 0);
    const totalCess = computedItems.reduce((s, it) => s + (it.amount * it.cess) / 100, 0);
    const grandTotal = subtotal + totalSgst + totalCgst + totalCess;

    const doc = {
      number: number || `INV-${Date.now()}`,
      invoiceDate: invoiceDate || new Date().toISOString().slice(0, 10),
      dueDate: dueDate || invoiceDate || new Date().toISOString().slice(0, 10),
      billTo,
      items: computedItems,
      notes: notes || "",
      terms: terms || "",
      totals: {
        subtotal,
        sgst: totalSgst,
        cgst: totalCgst,
        cess: totalCess,
        grandTotal,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await invoicesCol.insertOne(doc);
    return NextResponse.json({ _id: result.insertedId.toString(), ...doc }, { status: 201 });
  } catch (error) {
    console.error("Error creating invoice:", error);
    return NextResponse.json({ error: "Failed to create invoice" }, { status: 500 });
  }
}

// DELETE - delete invoice
export async function DELETE(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses?.length) {
      return NextResponse.json({ error: "User email not found" }, { status: 400 });
    }
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Invoice id is required" }, { status: 400 });
    }
    const client = await clientPromise;
    if (!DB_NAME) {
      return NextResponse.json({ error: "User company database not found" }, { status: 404 });
    }
    const db = client.db(DB_NAME);
    const invoicesCol = db.collection(COLLECTION_NAME);
    await invoicesCol.deleteOne({ _id: new ObjectId(id) });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting invoice:", error);
    return NextResponse.json({ error: "Failed to delete invoice" }, { status: 500 });
  }
}

