import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import clientPromise, {
  COLLECTIONS,
  DB_NAME,
} from "@/lib/mongodb";
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Separator } from "@/components/ui/separator";
import { Info, TrendingUp, AlertTriangle, PackageX, IndianRupee, Users } from "lucide-react"; // Added icons
import { Button } from "@/components/ui/button";
import { AssignmentStats } from "@/components/inventory/assignment-stats"; // Import new component

async function getDashboardData() {
  const client = await clientPromise;

  if (!DB_NAME) {
    return {
      counts: null,
      inventoryStats: null,
      latestProducts: null,
      latestPurchaseOrders: null,
      latestSalesOrders: null,
    };
  }
  const db = client.db(DB_NAME);

  const [
    productsCount,
    suppliersCount,
    categoriesCount,
    usersCount,
    warehousesCount,
    purchaseOrdersCount,
    salesOrdersCount,
    transactionsCount,
    inventoryStats, // New stats
    latestProducts,
    latestPurchaseOrders,
    latestSalesOrders,
  ] = await Promise.all([
    db.collection(COLLECTIONS.INVENTORY_PRODUCTS).countDocuments({}),
    db.collection(COLLECTIONS.INVENTORY_SUPPLIERS).countDocuments({}),
    db.collection(COLLECTIONS.INVENTORY_CATEGORIES).countDocuments({}),
    db.collection(COLLECTIONS.INVENTORY_OWNERSHIPS).countDocuments({}),
    db.collection(COLLECTIONS.INVENTORY_WAREHOUSES).countDocuments({}),
    db.collection(COLLECTIONS.INVENTORY_PURCHASE_ORDERS).countDocuments({}),
    db.collection(COLLECTIONS.INVENTORY_SALES_ORDERS).countDocuments({}),
    db.collection(COLLECTIONS.INVENTORY_TRANSACTIONS).countDocuments({}),
    // Aggregation for Value and Stock Status
    db.collection(COLLECTIONS.INVENTORY_PRODUCTS).aggregate([
      {
        $project: {
          price: 1,
          totalStock: { $sum: "$stock.quantity" }
        }
      },
      {
        $group: {
          _id: null,
          totalValue: { $sum: { $multiply: [{ $ifNull: ["$price", 0] }, { $ifNull: ["$totalStock", 0] }] } },
          lowStockCount: {
            $sum: { $cond: [{ $and: [{ $gt: ["$totalStock", 0] }, { $lte: ["$totalStock", 10] }] }, 1, 0] }
          },
          outOfStockCount: {
            $sum: { $cond: [{ $eq: ["$totalStock", 0] }, 1, 0] }
          }
        }
      }
    ]).toArray(),
    db
      .collection(COLLECTIONS.INVENTORY_PRODUCTS)
      .find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .project({ itemName: 1, sku: 1, price: 1, createdAt: 1 })
      .toArray(),
    db
      .collection(COLLECTIONS.INVENTORY_PURCHASE_ORDERS)
      .find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .project({ orderNumber: 1, status: 1, totalAmount: 1, createdAt: 1 })
      .toArray(),
    db
      .collection(COLLECTIONS.INVENTORY_SALES_ORDERS)
      .find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .project({ orderNumber: 1, status: 1, totalAmount: 1, createdAt: 1 })
      .toArray(),
  ]);

  return {
    counts: {
      productsCount,
      suppliersCount,
      categoriesCount,
      usersCount,
      warehousesCount,
      purchaseOrdersCount,
      salesOrdersCount,
      transactionsCount,
    },
    inventoryStats: inventoryStats[0] || { totalValue: 0, lowStockCount: 0, outOfStockCount: 0 },
    latestProducts,
    latestPurchaseOrders,
    latestSalesOrders,
  };
}

export default async function DashboardPage() {
  const data = await getDashboardData();
  const stats = data.inventoryStats;

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4"
            />
            <h1 className="text-base font-medium">Dashboard</h1>
            <div className="ml-auto flex items-center gap-2">
              <AssignmentStats />
              <Button
                variant="ghost"
                asChild
                size="sm"
                className="hidden sm:flex"
              >
                <a
                  href="https://github.com/shadcn-ui/ui/tree/main/apps/v4/app/(examples)/dashboard"
                  rel="noopener noreferrer"
                  target="_blank"
                  className="dark:text-foreground"
                >
                  <span className="flex items-center gap-1">
                    <Info className="w-4 h-4" />
                  </span>
                </a>
              </Button>
            </div>
          </div>
        </header>
        <div className="space-y-6 p-4 lg:p-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Overview</h2>
            <p className="text-muted-foreground">
              Get a quick overview of your inventory management system
            </p>
          </div>

          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Inventory Value</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  ₹{stats?.totalValue?.toLocaleString('en-IN') ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Estimated value of stock
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Low Stock Items</CardTitle>
                <AlertTriangle className="h-4 w-4 text-yellow-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-500">
                  {stats?.lowStockCount ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Items with &le; 10 qty
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Out of Stock</CardTitle>
                <PackageX className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600 dark:text-red-500">
                  {stats?.outOfStockCount ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Items with 0 qty
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Products</CardTitle>
                <PackageX className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.counts?.productsCount ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Active SKU count
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Suppliers</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.counts?.suppliersCount ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Registered suppliers
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Purchase Orders</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.counts?.purchaseOrdersCount ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Total POs raised
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Sales Orders</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.counts?.salesOrdersCount ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Total SOs received
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Warehouse</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.counts?.warehousesCount ?? 0}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Total Warehouses
                </p>
              </CardContent>
            </Card>
          </div>


          <div>
            <h2 className="text-2xl font-bold tracking-tight mb-4">
              Recent Activity
            </h2>
            <div className="grid gap-4 grid-cols-1 lg:grid-cols-3">
              <Card className="lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-lg">Latest Products</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.latestProducts?.length && data.latestProducts.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>SKU</TableHead>
                          <TableHead className="text-right">Price</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.latestProducts?.map((p: any) => (
                          <TableRow key={p._id.toString()}>
                            <TableCell className="font-medium">
                              {p.itemName}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {p.sku}
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              ₹{(p.price ?? 0).toFixed(2)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <p>No products yet</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-lg">
                    Latest Purchase Orders
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {data.latestPurchaseOrders?.length && data.latestPurchaseOrders.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.latestPurchaseOrders.map((o: any) => (
                          <TableRow key={o._id.toString()}>
                            <TableCell className="font-medium">
                              {o.orderNumber}
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center rounded-full px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                                {o.status}
                              </span>
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              ₹{(o.totalAmount ?? 0).toFixed(2)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <p>No purchase orders yet</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-lg">Latest Sales Orders</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.latestSalesOrders?.length && data.latestSalesOrders.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.latestSalesOrders?.map((o: any) => (
                          <TableRow key={o._id.toString()}>
                            <TableCell className="font-medium">
                              {o.orderNumber}
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center rounded-full px-2 py-1 text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                                {o.status}
                              </span>
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              ₹{(o.totalAmount ?? 0).toFixed(2)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <p>No sales orders yet</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
