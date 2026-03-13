import { MongoClient, MongoClientOptions } from 'mongodb';
import { attachDatabasePool } from '@vercel/functions';

const options: MongoClientOptions = {
  appName: "devrel.vercel.integration",
  maxIdleTimeMS: 5000
};

if (!process.env.MONGODB_URI) {
  throw new Error("Please add your Mongo URI to .env.local");
}

const clientPromise = new MongoClient(process.env.MONGODB_URI, options);

// Attach the client to ensure proper cleanup on function suspension
attachDatabasePool(clientPromise);

export default clientPromise;

export const DB_NAME = "DSICON_FARMERS_NIKHILESHRANA";

// Collection names
export const COLLECTIONS = {
  // Employee collections
  EMPLOYEES: "Employees",

  // Farmer collections
  FARMERS: "Farmers",

  // HR collections
  ATTENDANCE: "HRAttendance",
  LOCATIONS: "Locations",
  HR_PROJECTS: "HR_Projects",

  // Inventory collections
  INVENTORY_CATEGORIES: "InventoryCategories",
  INVENTORY_TRANSACTIONS: "InventoryTransactions",
  INVENTORY_OWNERSHIPS: "InventoryOwnerships",
  INVENTORY_WAREHOUSES: "InventoryWarehouses",
  INVENTORY_SUPPLIERS: "InventorySuppliers",
  INVENTORY_SALES_ORDERS: "InventorySalesOrders",
  INVENTORY_PURCHASE_ORDERS: "InventoryPurchaseOrders",
  INVENTORY_INVOICES: "InventoryInvoices",
  INVENTORY_PRODUCTS: "InventoryProducts",
  INVENTORY_PRODUCT_SERIALS: "InventoryProductSerials",
  INVENTORY_POS_TRANSACTIONS: "InventoryPOSTransactions",
  INVENTORY_CUSTOMERS: "InventoryCustomers",

  // Access collections
  SOFTWARE_ACCESS: "SoftwareAccess",

  // Company settings/info collections
  COMPANY_INFO: "CompanyInfo",
} as const;
