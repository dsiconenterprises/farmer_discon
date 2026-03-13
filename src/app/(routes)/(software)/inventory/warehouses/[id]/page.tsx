"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Package,
  MapPin,
  Plus,
  Eye,
  Trash2,
  RotateCcw,
  ArrowRightLeft,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "@/components/app-sidebar";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import MultiSelect from "@/components/ui/multi-select"; // We'll create this if it doesn't exist, or use a similar checkbox approach. Actually, standard shadcn doesn't have MultiSelect built in like this easily. I'll use a custom drawer/dialog to select serials.

interface Warehouse {
  _id: string;
  name: string;
  location: {
    address: string;
    city: string;
    state: string;
    zipcode: string;
    country: string;
  };
  contact: {
    name: string;
    phone: string;
    email: string;
  };
}

interface Product {
  _id: string;
  itemName: string;
  sku: string;
  brand: string;
  description?: string;
  price: number;
  gstRate?: number;
  stock?: Array<{
    warehouseId: string | { toString(): string };
    quantity: number;
    quantityForSale?: number;
    status: string;
  }>;
}

interface Assignment {
  _id: string;
  warehouseId: string;
  productId: string;
  assignedTo: string;
  quantity: number;
  serialNumbers?: string[];
}

interface Employee {
  _id: string;
  name: string;
  email: string;
  employeeId: string;
}

export default function WarehouseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const warehouseId = params.id as string;

  const [warehouse, setWarehouse] = useState<Warehouse | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);

  // Assignment State — now derived from product serials via /api/inventory/assignments
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [assignSheetOpen, setAssignSheetOpen] = useState(false);
  const [viewAssignmentsOpen, setViewAssignmentsOpen] = useState(false);
  const [viewProduct, setViewProduct] = useState<Product | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);

  // Assignment Form State
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [assignmentRows, setAssignmentRows] = useState<{ productId: string; quantity: string; serialIds: string[] }[]>([{ productId: "", quantity: "", serialIds: [] }]);

  // Return Items State
  const [returnSheetOpen, setReturnSheetOpen] = useState(false);
  const [returnEmployee, setReturnEmployee] = useState("");
  const [returnQuantities, setReturnQuantities] = useState<Record<string, { quantity: string, serialIds: string[] }>>({});
  const [isReturning, setIsReturning] = useState(false);

  // Transfer Stock State
  const [transferSheetOpen, setTransferSheetOpen] = useState(false);
  const [transferTargetWarehouse, setTransferTargetWarehouse] = useState("");
  const [transferRows, setTransferRows] = useState<{ productId: string; quantity: string; serialIds: string[] }[]>([{ productId: "", quantity: "", serialIds: [] }]);
  const [isTransferring, setIsTransferring] = useState(false);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);

  // Serials State
  const [availableSerials, setAvailableSerials] = useState<Record<string, { value: string; label: string }[]>>({});
  const [assignedSerials, setAssignedSerials] = useState<Record<string, { value: string; label: string }[]>>({});

  const fetchSerialsForProduct = async (productId: string, type: "available" | "assigned", empId?: string) => {
    try {
      let url = `/api/inventory/product-serials?productId=${productId}&warehouseId=${warehouseId}&limit=1000`;
      if (type === "available") {
        url += "&status=In Stock";
      } else if (type === "assigned" && empId) {
        url += `&status=Assigned&assignedTo=${empId}`;
      }

      const response = await fetch(url);
      if (response.ok) {
        const result = await response.json();
        const options = (result.data || []).map((s: any) => ({
          value: s._id,
          label: s.serialNumber
        }));

        if (type === "available") {
          setAvailableSerials(prev => ({ ...prev, [productId]: options }));
        } else {
          setAssignedSerials(prev => ({ ...prev, [productId]: options }));
        }
      }
    } catch (error) {
      console.error(`Error fetching ${type} serials:`, error);
    }
  };

  // Assignments are now derived from product serials — GET /api/inventory/assignments
  // runs a MongoDB aggregation on INVENTORY_PRODUCT_SERIALS (status=Assigned).
  const fetchAssignments = async () => {
    try {
      const response = await fetch(`/api/inventory/assignments?warehouseId=${warehouseId}`);
      if (response.ok) {
        const result = await response.json();
        setAssignments(result.data || []);
      }
    } catch (error) {
      console.error("Error fetching assignments:", error);
    }
  };

  const fetchEmployees = async () => {
    try {
      const response = await fetch(`/api/hr/employees?limit=1000`);
      if (response.ok) {
        const result = await response.json();
        setEmployees(result.employees || []);
      }
    } catch (error) {
      console.error("Error fetching employees:", error);
    }
  };

  const fetchWarehouses = async () => {
    try {
      const response = await fetch(`/api/inventory/warehouses`);
      if (response.ok) {
        const result = await response.json();
        setWarehouses(result.data || []);
      }
    } catch (error) {
      console.error("Error fetching warehouses:", error);
    }
  };

  useEffect(() => {
    if (warehouseId) {
      fetchWarehouse();
      fetchProducts();
      fetchAssignments();
      fetchEmployees();
      fetchWarehouses();
    }
  }, [warehouseId]);

  useEffect(() => {
    if (returnEmployee && returnSheetOpen) {
      // Derive which products are assigned to this employee from serial aggregation
      const assignedProducts = assignments
        .filter((a: any) => a.assignedTo?.toString() === returnEmployee)
        .map((a: any) => a.productId?.toString());
      const uniqueProducts = Array.from(new Set(assignedProducts));
      uniqueProducts.forEach((pid: any) => {
        fetchSerialsForProduct(pid, "assigned", returnEmployee);
      });
    }
  }, [returnEmployee, returnSheetOpen, assignments]);

  useEffect(() => {
    if (!returnSheetOpen) {
      setReturnEmployee("");
      setReturnQuantities({});
    }
  }, [returnSheetOpen]);

  useEffect(() => {
    if (!assignSheetOpen) {
      setSelectedEmployee("");
      setAssignmentRows([{ productId: "", quantity: "", serialIds: [] as string[] }]);
    }
  }, [assignSheetOpen]);

  useEffect(() => {
    if (!transferSheetOpen) {
      setTransferTargetWarehouse("");
      setTransferRows([{ productId: "", quantity: "", serialIds: [] as string[] }]);
    }
  }, [transferSheetOpen]);

  // assignmentsByProduct: count of Assigned serials per product, derived from serial aggregation
  const assignmentsByProduct = useMemo(() => {
    const map = new Map<string, number>();
    assignments.forEach((a: any) => {
      const pid = a.productId?.toString();
      if (pid) {
        map.set(pid, (map.get(pid) || 0) + (a.quantity || 0));
      }
    });
    return map;
  }, [assignments]);

  const getProductStats = (product: Product) => {
    const totalQty = getProductQuantity(product);
    const assignedQty = assignmentsByProduct.get(product._id?.toString()) || 0;
    const availableQty = totalQty - assignedQty;
    return { totalQty, assignedQty, availableQty };
  };
  const handleAssignProduct = async () => {
    if (!selectedEmployee) {
      toast.error("Please select an employee");
      return;
    }

    const validRows = assignmentRows.filter(row => row.productId && row.serialIds.length > 0);
    if (validRows.length === 0) {
      toast.error("Please select at least one serial number to assign");
      return;
    }

    setIsAssigning(true);
    try {
      const results = await Promise.all(
        validRows.map(async (row) => {
          const product = products.find((p) => p._id === row.productId);
          const productName = product ? product.itemName : "Unknown Product";

          try {
            const response = await fetch("/api/inventory/assignments", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                warehouseId,
                productId: row.productId,
                assignedTo: selectedEmployee,
                quantity: row.serialIds.length > 0 ? row.serialIds.length : Number(row.quantity),
                serialIds: row.serialIds
              }),
            });

            if (response.ok) {
              return { success: true, productName };
            } else {
              const data = await response.json();
              return {
                success: false,
                productName,
                error: data.error || "Unknown server error",
              };
            }
          } catch (error) {
            return {
              success: false,
              productName,
              error: "Network connection failed",
            };
          }
        })
      );

      const failures = results.filter((r) => !r.success);

      if (failures.length === 0) {
        toast.success("Products assigned successfully");
        setAssignSheetOpen(false);
        setSelectedEmployee("");
        setAssignmentRows([{ productId: "", quantity: "", serialIds: [] as string[] }]);
        fetchAssignments();
      } else {
        const errorDescriptions = failures
          .map((f) => `${f.productName}: ${f.error}`)
          .join("\n");

        toast.error(`Failed to assign ${failures.length} items`, {
          description: errorDescriptions,
          duration: 5000,
        });

        // Refresh assignments if at least one succeeded
        if (failures.length < validRows.length) {
          fetchAssignments();
        }
      }
    } catch (error) {
      toast.error("Failed to assign products");
      console.error(error);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleReturnProduct = async (assignmentId: string, productId: string, assignedTo: string, currentInput: { quantity: string, serialIds: string[] }) => {
    const quantity = currentInput.serialIds.length;
    if (!quantity || quantity <= 0) {
      toast.error("Please select at least one serial number to return");
      return;
    }

    setIsReturning(true);
    try {
      const response = await fetch("/api/inventory/assignments", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId,
          productId,
          assignedTo,
          quantity,
          serialIds: currentInput.serialIds
        }),
      });

      if (response.ok) {
        toast.success("Items returned successfully");
        setReturnQuantities(prev => ({ ...prev, [assignmentId]: { quantity: "", serialIds: [] } })); // Clear input
        fetchAssignments(); // Refresh assignments
      } else {
        const data = await response.json();
        toast.error(data.error || "Failed to return items");
      }
    } catch (error) {
      console.error("Error returning items:", error);
      toast.error("Network error");
    } finally {
      setIsReturning(false);
    }
  };

  const updateRow = (index: number, field: "productId" | "quantity" | "serialIds", value: any) => {
    const newRows = [...assignmentRows];
    newRows[index] = { ...newRows[index], [field]: value };

    // Automatically fetch serials if product selected
    if (field === "productId" && value) {
      fetchSerialsForProduct(value, "available");
    }

    // Automatically update quantity if serials selected
    if (field === "serialIds") {
      newRows[index].quantity = (value as string[]).length.toString();
    }

    setAssignmentRows(newRows);
  };

  const addRow = () => {
    setAssignmentRows([...assignmentRows, { productId: "", quantity: "", serialIds: [] as string[] }]);
  };

  const removeRow = (index: number) => {
    if (assignmentRows.length === 1) {
      setAssignmentRows([{ productId: "", quantity: "", serialIds: [] as string[] }]);
      return;
    }
    const newRows = assignmentRows.filter((_, i) => i !== index);
    setAssignmentRows(newRows);
  };

  // Transfer Logic
  const handleTransferStock = async () => {
    if (!transferTargetWarehouse) {
      toast.error("Please select a destination warehouse");
      return;
    }

    if (transferTargetWarehouse === warehouseId) {
      toast.error("Cannot transfer to the same warehouse");
      return;
    }

    const validRows = transferRows.filter(row => row.productId && row.serialIds.length > 0);
    if (validRows.length === 0) {
      toast.error("Please select at least one serial number to transfer");
      return; // Added return here to prevent further execution if no valid rows
    }

    setIsTransferring(true);
    try {
      const response = await fetch("/api/inventory/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceWarehouseId: warehouseId,
          targetWarehouseId: transferTargetWarehouse,
          items: validRows.map(r => ({
            productId: r.productId,
            quantity: r.serialIds.length > 0 ? r.serialIds.length : Number(r.quantity),
            serialIds: r.serialIds
          }))
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success(data.message || "Stock transfer successful");
        setTransferSheetOpen(false);
        setTransferTargetWarehouse("");
        setTransferRows([{ productId: "", quantity: "", serialIds: [] as string[] }]);
        fetchProducts(); // Refresh products to show updated stock
      } else {
        toast.error(data.error || "Failed to transfer stock");
      }

    } catch (error) {
      console.error("Error transferring stock:", error);
      toast.error("Failed to transfer stock");
    } finally {
      setIsTransferring(false);
    }
  };

  const updateTransferRow = (index: number, field: "productId" | "quantity" | "serialIds", value: any) => {
    const newRows = [...transferRows];
    newRows[index] = { ...newRows[index], [field]: value };

    // Automatically fetch serials if product selected
    if (field === "productId" && value) {
      fetchSerialsForProduct(value, "available");
    }

    // Automatically update quantity if serials selected
    if (field === "serialIds") {
      newRows[index].quantity = (value as string[]).length.toString();
    }

    setTransferRows(newRows);
  };

  const addTransferRow = () => {
    setTransferRows([...transferRows, { productId: "", quantity: "", serialIds: [] as string[] }]);
  };

  const removeTransferRow = (index: number) => {
    if (transferRows.length === 1) {
      setTransferRows([{ productId: "", quantity: "", serialIds: [] as string[] }]);
      return;
    }
    const newRows = transferRows.filter((_, i) => i !== index);
    setTransferRows(newRows);
  };



  const fetchWarehouse = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/inventory/warehouses/${warehouseId}`);
      if (response.ok) {
        const data = await response.json();
        setWarehouse(data);
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to fetch warehouse");
        router.push("/inventory/warehouses");
      }
    } catch (error) {
      console.error("Error fetching warehouse:", error);
      toast.error("Failed to load warehouse");
      router.push("/inventory/warehouses");
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      setProductsLoading(true);
      const response = await fetch(
        `/api/inventory/products?warehouseId=${warehouseId}&limit=1000`
      );
      if (response.ok) {
        const result = await response.json();
        setProducts(result.data || []);
      } else {
        toast.error("Failed to fetch products");
      }
    } catch (error) {
      console.error("Error fetching products:", error);
      toast.error("Failed to load products");
    } finally {
      setProductsLoading(false);
    }
  };

  const getProductQuantity = (product: Product): number => {
    if (!product.stock || !warehouseId) return 0;
    const stockEntry = product.stock.find((s) => {
      const stockId = String(s.warehouseId);
      return stockId === String(warehouseId);
    });
    return stockEntry?.quantity || 0;
  };

  const getProductStatus = (product: Product): string => {
    if (!product.stock || !warehouseId) return "N/A";
    const stockEntry = product.stock.find((s) => {
      const stockId = String(s.warehouseId);
      return stockId === String(warehouseId);
    });
    return stockEntry?.status || "N/A";
  };

  const getStatusBadge = (status: string) => {
    if (status === "In Stock") {
      return <Badge className="bg-green-600">In Stock</Badge>;
    } else if (status === "Low Stock") {
      return <Badge className="bg-yellow-600">Low Stock</Badge>;
    } else if (status === "Out of Stock") {
      return <Badge variant="destructive">Out of Stock</Badge>;
    }
    return <Badge variant="secondary">{status}</Badge>;
  };

  const columns: ColumnDef<Product>[] = [
    {
      accessorKey: "itemName",
      header: "Product",
      cell: ({ row }) => (
        <div className="font-medium min-w-[180px]">{row.original.itemName}</div>
      ),
    },
    {
      accessorKey: "sku",
      header: "SKU",
      cell: ({ row }) => (
        <Badge variant="outline" className="font-mono text-xs">
          {row.original.sku}
        </Badge>
      ),
    },
    {
      accessorKey: "brand",
      header: "Brand",
      cell: ({ row }) => (
        <div className="text-sm">{row.original.brand || "-"}</div>
      ),
    },
    {
      id: "totalQty",
      header: "Total",
      cell: ({ row }) => {
        const { totalQty } = getProductStats(row.original);
        return (
          <div className="text-sm">
            {totalQty}
          </div>
        );
      },
    },
    {
      id: "assignedQty",
      header: "Assigned",
      cell: ({ row }) => {
        const { assignedQty } = getProductStats(row.original);
        return (
          <div className="text-sm">
            {assignedQty}
          </div>
        );
      },
    },
    {
      id: "availableQty",
      header: "Available",
      cell: ({ row }) => {
        const { availableQty } = getProductStats(row.original);
        return (
          <div className={availableQty < 0 ? "text-destructive font-semibold" : "text-sm"}>
            {availableQty}
          </div>
        );
      },
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = getProductStatus(row.original);
        return getStatusBadge(status);
      },
    },
    {
      accessorKey: "price",
      header: "Price",
      cell: ({ row }) => (
        <div className="text-sm">₹{row.original.price.toFixed(2)}</div>
      ),
    },
    {
      id: "gst",
      header: "GST",
      cell: ({ row }) => {
        const gstAmount = (row.original.price * (row.original.gstRate || 0)) / 100;
        return (
          <div className="text-sm">
            {row.original.gstRate || 0}%
            <span className="text-muted-foreground ml-1">
              (₹{gstAmount.toFixed(2)})
            </span>
          </div>
        );
      },
    },
    {
      id: "mrp",
      header: "MRP",
      cell: ({ row }) => {
        const gstAmount = (row.original.price * (row.original.gstRate || 0)) / 100;
        const mrp = row.original.price + gstAmount;
        return (
          <div className="text-sm font-semibold">₹{mrp.toFixed(2)}</div>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setViewProduct(row.original);
            setViewAssignmentsOpen(true);
          }}
        >
          <Eye className="h-5 w-5" />
        </Button>
      ),
    },
  ];

  if (loading) {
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
          <header className="flex h-16 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
            <div className="flex w-full items-center gap-2 px-4">
              <div className="flex flex-col gap-1">
                <Skeleton className="h-4 w-[200px]" />
              </div>
            </div>
          </header>
          <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <Skeleton className="h-9 w-[250px]" />
                <div className="flex gap-2">
                  <Skeleton className="h-9 w-[100px]" />
                  <Skeleton className="h-9 w-[120px]" />
                </div>
              </div>
              <div className="rounded-md border">
                <div className="h-12 border-b px-4 flex items-center gap-4">
                  <Skeleton className="h-4 w-full" />
                </div>
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-16 border-b px-4 flex items-center gap-4">
                    <Skeleton className="h-4 w-[200px]" />
                    <Skeleton className="h-4 w-[100px] ml-auto" />
                    <Skeleton className="h-4 w-[100px]" />
                    <Skeleton className="h-4 w-[100px]" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    );
  }

  if (!warehouse) {
    return null;
  }

  const getEmployeeName = (id: string) => {
    const emp = employees.find(e => e._id === id);
    return emp ? `${emp.name} (${emp.employeeId})` : "Unknown Employee";
  };

  const getProductName = (id: string) => {
    const prod = products.find(p => p._id === id);
    return prod ? prod.itemName : "Unknown Product";
  };

  const getFormattedDate = (date?: any) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString();
  };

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
            <div className="flex w-full justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push("/inventory/warehouses")}
                  className="gap-2"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <Separator
                  orientation="vertical"
                  className="mx-2 data-[orientation=vertical]:h-4"
                />
                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <h1 className="text-base font-medium hidden sm:block">
                  {warehouse.name},
                </h1>
                <p className="font-medium hidden sm:block">
                  {warehouse.location.address}, {warehouse.location.city},{" "}
                  {warehouse.location.state}, {warehouse.location.zipcode},{" "}
                  {warehouse.location.country}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-primary" />
                Products ({products.length})
              </div>
            </div>
          </div>
        </header>

        <div className="space-y-4 p-4 md:p-6">
          {productsLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                <p className="text-muted-foreground">Loading products...</p>
              </div>
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">
                No products found in this warehouse
              </p>
              <div className="flex gap-2 justify-center">
                <Button onClick={() => setAssignSheetOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Assign Product
                </Button>
                <Button variant="outline" onClick={() => setReturnSheetOpen(true)}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Return Items
                </Button>
                <Button variant="outline" onClick={() => setTransferSheetOpen(true)}>
                  <ArrowRightLeft className="h-4 w-4 mr-2" />
                  Transfer Stock
                </Button>
              </div>
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={products}
              loading={productsLoading}
              searchKey="itemName"
              leftActions={
                <div className="flex gap-2">
                  <Button onClick={() => setAssignSheetOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Assign Stock
                  </Button>
                  <Button onClick={() => setReturnSheetOpen(true)}>
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Return Stock
                  </Button>
                  <Button onClick={() => setTransferSheetOpen(true)}>
                    <ArrowRightLeft className="h-4 w-4 mr-2" />
                    Transfer Stock
                  </Button>
                </div>
              }
            />
          )}
        </div>

        <Sheet open={assignSheetOpen} onOpenChange={setAssignSheetOpen}>
          <SheetContent className="max-w-lg">
            <SheetHeader className="border-b">
              <SheetTitle>Assign Product</SheetTitle>
              <SheetDescription>
                Assign warehouse stock to an employee.
              </SheetDescription>
            </SheetHeader>
            <ScrollArea className="h-[calc(70dvh)] px-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Employee</Label>
                  <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select Employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((emp) => (
                        <SelectItem key={emp._id} value={emp._id}>
                          {emp.name} ({emp.employeeId})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {assignmentRows.map((row, index) => (
                  <div key={index} className="flex flex-col gap-3 p-3 border rounded-lg bg-muted/10 w-full relative">
                    <div className="w-full space-y-2">
                      <Label className="text-xs">Product</Label>
                      <Select
                        value={row.productId}
                        onValueChange={(val) => updateRow(index, "productId", val)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select product" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((product) => {
                            const stockItem = product.stock?.find(
                              (s: any) => s.warehouseId === warehouseId
                            );
                            const totalStock = stockItem?.quantity || 0;

                            // Calculate assigned quantity here
                            const productAssignments = assignments.filter((a: any) => a.productId === product._id);
                            const assignedQty = productAssignments.reduce((acc: number, curr: any) => acc + (Number(curr.quantity) || 0), 0);
                            const availableQty = totalStock - assignedQty;

                            const isSelectedElseWhere = assignmentRows.some(
                              (r, siblingIdx) => siblingIdx !== index && r.productId === product._id
                            );

                            return (
                              <SelectItem key={product._id} value={product._id} disabled={availableQty <= 0 || isSelectedElseWhere}>
                                {product.itemName} {product.sku ? `(${product.sku})` : ""} - {availableQty} available
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex gap-2 items-end w-full">
                      <div className="flex-1 space-y-1.5 min-w-0">
                        <Label className="text-xs">Select Serials <span className="text-muted-foreground font-normal">(Qty: {row.serialIds.length})</span></Label>
                        <MultiSelect
                          options={availableSerials[row.productId] || []}
                          selected={row.serialIds}
                          onChange={(selected) => updateRow(index, "serialIds", selected)}
                          placeholder={row.productId ? "Select Serials..." : "Select Product First"}
                          className="w-full bg-background"
                        />
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => removeRow(index)}
                        className="text-destructive shrink-0 h-9 w-9"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addRow}
                  className="w-full"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Another Product
                </Button>
              </div>
            </ScrollArea>
            <SheetFooter className="border-t">
              <Button variant="outline" onClick={() => setAssignSheetOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAssignProduct} disabled={isAssigning}>
                {isAssigning ? "Assigning..." : "Assign"}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        <Sheet open={viewAssignmentsOpen} onOpenChange={setViewAssignmentsOpen}>
          <SheetContent className="sm:max-w-md">
            <SheetHeader className="border-b">
              <SheetTitle>
                Assignments: {viewProduct?.itemName || "Product"}
              </SheetTitle>
              <SheetDescription>
                View employees assigned to this product.
              </SheetDescription>
            </SheetHeader>
            <ScrollArea className="p-2 h-full overflow-y-auto">
              {assignments.filter(a => a.productId === viewProduct?._id).length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No assignments found for this product.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Assigned To</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assignments
                      .filter(a => a.productId === viewProduct?._id)
                      .map((assignment) => (
                        <TableRow key={assignment._id}>
                          <TableCell>
                            {getEmployeeName(assignment.assignedTo)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="font-bold">{assignment.quantity}</div>
                            {assignment.serialNumbers && assignment.serialNumbers.length > 0 && (
                              <div className="text-xs text-muted-foreground mt-1 text-wrap max-w-xs ml-auto">
                                Serials: {assignment.serialNumbers.join(", ")}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground text-xs align-top pt-4">
                            {getFormattedDate((assignment as any).assignedDate || (assignment as any).updatedAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>
          </SheetContent>
        </Sheet>

        <Sheet open={returnSheetOpen} onOpenChange={setReturnSheetOpen}>
          <SheetContent className="max-w-lg">
            <SheetHeader className="border-b">
              <SheetTitle>Return Items</SheetTitle>
              <SheetDescription>
                Return assigned items from an employee back to warehouse stock.
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 px-4 h-full flex flex-col">
              <div className="space-y-2">
                <Label>Employee</Label>
                <Select value={returnEmployee} onValueChange={setReturnEmployee}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
                      <SelectItem key={emp._id} value={emp._id}>
                        {emp.name} ({emp.employeeId})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {returnEmployee && (
                <div className="flex-1 overflow-y-auto border rounded-md p-2">
                  {assignments.filter(a => a.assignedTo === returnEmployee).length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No assignments found for this employee.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {assignments
                        .filter(a => a.assignedTo === returnEmployee)
                        .map((assignment) => {
                          const product = products.find(p => p._id === assignment.productId);
                          if (!product) return null;

                          return (
                            <div key={assignment._id} className="flex flex-col gap-3 p-3 border rounded-lg bg-muted/10">
                              <div className="flex justify-between items-start">
                                <div>
                                  <div className="font-medium text-sm">{product.itemName}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {product.sku} • Assigned: <span className="font-semibold">{assignment.quantity}</span>
                                  </div>
                                </div>
                              </div>
                              <div className="flex gap-2 items-end">
                                <div className="flex-1 space-y-1.5">
                                  <Label className="text-xs">
                                    Select Serials to Return <span className="text-muted-foreground font-normal">(Selected: {returnQuantities[assignment._id]?.serialIds?.length || 0})</span>
                                  </Label>
                                  <MultiSelect
                                    options={assignedSerials[assignment.productId] || []}
                                    selected={returnQuantities[assignment._id]?.serialIds || []}
                                    onChange={(selected) => {
                                      setReturnQuantities(prev => ({
                                        ...prev,
                                        [assignment._id]: {
                                          ...prev[assignment._id],
                                          serialIds: selected,
                                          // Auto-update quantity based on selection
                                          quantity: selected.length.toString()
                                        }
                                      }));
                                    }}
                                    placeholder="Select Serials"
                                    className="w-full bg-background"
                                  />
                                </div>
                                <Button
                                  size="sm"
                                  onClick={() => handleReturnProduct(assignment._id, assignment.productId, assignment.assignedTo, returnQuantities[assignment._id] || { quantity: "", serialIds: [] })}
                                  disabled={isReturning || !returnQuantities[assignment._id]?.quantity || Number(returnQuantities[assignment._id]?.quantity) <= 0}
                                  className="shrink-0 h-9"
                                >
                                  Return
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}
            </div>
            <SheetFooter className="border-t">
              <Button variant="outline" onClick={() => setReturnSheetOpen(false)}>
                Cancel
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        <Sheet open={transferSheetOpen} onOpenChange={setTransferSheetOpen}>
          <SheetContent className="max-w-lg">
            <SheetHeader className="border-b">
              <SheetTitle>Transfer Stock</SheetTitle>
              <SheetDescription>
                Move stock from this warehouse to another location.
              </SheetDescription>
            </SheetHeader>
            <ScrollArea className="overflow-y-auto px-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Destination Warehouse</Label>
                  <Select value={transferTargetWarehouse} onValueChange={setTransferTargetWarehouse}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select Warehouse" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses
                        .filter(w => w._id !== warehouseId)
                        .map((w) => (
                          <SelectItem key={w._id} value={w._id}>
                            {w.name} ({w.location.city})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                {transferRows.map((row, index) => (
                  <div key={index} className="flex flex-col gap-3 p-3 border rounded-lg bg-muted/10 w-full relative">
                    <div className="w-full space-y-2">
                      <Label className="text-xs">Product</Label>
                      <Select
                        value={row.productId}
                        onValueChange={(val) => updateTransferRow(index, "productId", val)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select product" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((product) => {
                            const stockItem = product.stock?.find(
                              (s: any) => s.warehouseId === warehouseId
                            );
                            const totalStock = stockItem?.quantity || 0;

                            // Calculate assigned quantity here
                            const productAssignments = assignments.filter((a: any) => a.productId === product._id);
                            const assignedQty = productAssignments.reduce((acc: number, curr: any) => acc + (Number(curr.quantity) || 0), 0);
                            const availableQty = totalStock - assignedQty;

                            const isSelectedElseWhere = transferRows.some(
                              (r, siblingIdx) => siblingIdx !== index && r.productId === product._id
                            );

                            return (
                              <SelectItem key={product._id} value={product._id} disabled={availableQty <= 0 || isSelectedElseWhere}>
                                {product.itemName} {product.sku ? `(${product.sku})` : ""} - {availableQty} available
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex gap-2 items-end w-full">
                      <div className="flex-1 space-y-1.5 min-w-0">
                        <Label className="text-xs">Select Serials <span className="text-muted-foreground font-normal">(Qty: {row.serialIds.length})</span></Label>
                        <MultiSelect
                          options={availableSerials[row.productId] || []}
                          selected={row.serialIds}
                          onChange={(selected) => updateTransferRow(index, "serialIds", selected)}
                          placeholder={row.productId ? "Select Serials..." : "Select Product First"}
                          className="w-full bg-background"
                        />
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => removeTransferRow(index)}
                        className="text-destructive shrink-0 h-9 w-9"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addTransferRow}
                  className="w-full"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Another Product
                </Button>
              </div>
            </ScrollArea>
            <SheetFooter className="border-t">
              <Button variant="outline" onClick={() => setTransferSheetOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleTransferStock} disabled={isTransferring}>
                {isTransferring ? "Transferring..." : "Transfer Stock"}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </SidebarInset >
    </SidebarProvider >
  );
}
