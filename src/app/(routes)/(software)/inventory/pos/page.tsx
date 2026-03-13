"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import MultiSelect from "@/components/ui/multi-select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { generateTaxInvoice } from "@/lib/invoice-utils";
import {
    Search,
    ShoppingCart,
    Trash2,
    Plus,
    Minus,
    CreditCard,
    Loader2,
    Package,
    Warehouse, // Import Warehouse icon
    RefreshCw,
    User,
    Printer,
    FileText,
    X,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@clerk/nextjs";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";

// --- Types ---

interface WarehouseType {
    _id: string;
    name: string;
    location?: {
        address: string;
        city: string;
        state: string;
        zipcode: string;
        country: string;
    };
    contact?: {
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
    price: number;
    gstRate?: number;
    hsnCode?: string;
    images?: {
        url: string;
        alt?: string;
        isPrimary?: boolean;
    }[];
    stock?: Array<{
        warehouseId: string | { toString(): string };
        quantity: number;
        status: string;
    }>;
}

interface Assignment {
    _id: string;
    warehouseId: string;
    productId: string;
    assignedTo: string;
    quantity: number;
}

interface CartItem extends Product {
    serialIds: string[];
}

// --- Component ---

export default function POSPage() {
    // State
    const [warehouses, setWarehouses] = useState<WarehouseType[]>([]);
    const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>("");
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(false);
    const [productsLoading, setProductsLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [cart, setCart] = useState<CartItem[]>([]);
    const [processing, setProcessing] = useState(false);
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [availableSerials, setAvailableSerials] = useState<Record<string, { label: string; value: string }[]>>({});
    const [companyInfo, setCompanyInfo] = useState<any>(null);

    // Customer Details
    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [isFarmerFound, setIsFarmerFound] = useState(false);

    // Invoice / Print State
    const [showInvoice, setShowInvoice] = useState(false);
    const [lastOrder, setLastOrder] = useState<{
        items: any[];
        subtotalAmount: number;
        taxAmount: number;
        totalAmount: number;
        orderId?: string;
        date: Date;
        warehouseName?: string;
        soldBy?: string;
    } | null>(null);

    const { user } = useUser();

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const itemsPerPage = 8;

    // --- Data Fetching ---

    useEffect(() => {
        fetchWarehouses();
        fetchCompanyInfo();
    }, []);

    useEffect(() => {
        if (selectedWarehouseId) {
            fetchProducts(selectedWarehouseId, currentPage, searchQuery);
            fetchAssignments(selectedWarehouseId);
            setCart([]); // Clear cart on warehouse change
            setAvailableSerials({});
        } else {
            setProducts([]);
            setAssignments([]);
            setTotalPages(1);
        }
    }, [selectedWarehouseId, currentPage]);

    // Added debounce-like effect or just refetch on search Submit. For simplicity, refetch when `searchQuery` state stabilises (on blur or via a button).
    // Or just run the effect when searchQuery changes, if backend is fast. We will just use an effect with a delay.
    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            if (selectedWarehouseId) {
                setCurrentPage(1); // reset to page 1 on new search
                fetchProducts(selectedWarehouseId, 1, searchQuery);
            }
        }, 350);
        return () => clearTimeout(delayDebounceFn);
    }, [searchQuery]);

    // Customer Lookup Effect
    useEffect(() => {
        if (customerPhone.length >= 10) {
            const lookupCustomer = async () => {
                try {
                    const res = await fetch(`/api/inventory/customers?phone=${customerPhone}`);
                    if (res.ok) {
                        const data = await res.json();
                        if (data && data.name) {
                            setCustomerName(data.name);
                            setIsFarmerFound(true);
                            toast.info(`Welcome back, ${data.name}!`, { duration: 2000 });
                        } else {
                            setIsFarmerFound(false);
                            setCustomerName("");
                        }
                    } else {
                        setIsFarmerFound(false);
                    }
                } catch (error) {
                    console.error("Error looking up customer:", error);
                    setIsFarmerFound(false);
                }
            };
            lookupCustomer();
        } else {
            setIsFarmerFound(false);
        }
    }, [customerPhone]);

    const router = useRouter();

    const fetchWarehouses = async () => {
        try {
            setLoading(true);
            const res = await fetch("/api/inventory/warehouses");
            if (res.ok) {
                const data = await res.json();
                setWarehouses(data.data || []);
            }
        } catch (error) {
            toast.error("Failed to load warehouses");
        } finally {
            setLoading(false);
        }
    };

    const fetchCompanyInfo = async () => {
        try {
            const res = await fetch("/api/company/info");
            if (res.ok) {
                const data = await res.json();
                setCompanyInfo(data.data);
            }
        } catch (error) {
            console.error("Failed to load company info");
        }
    };

    const fetchProducts = async (warehouseId: string, page: number, search: string) => {
        try {
            setProductsLoading(true);
            const res = await fetch(`/api/inventory/products?warehouseId=${warehouseId}&limit=${itemsPerPage}&page=${page}&search=${encodeURIComponent(search)}`);
            if (res.ok) {
                const data = await res.json();
                setProducts(data.data || []);
                setTotalPages(data.totalPages || 1);
            }
        } catch (error) {
            toast.error("Failed to load products");
        } finally {
            setProductsLoading(false);
        }
    };

    const fetchAssignments = async (warehouseId: string) => {
        try {
            const res = await fetch(`/api/inventory/assignments?warehouseId=${warehouseId}`);
            if (res.ok) {
                const result = await res.json();
                setAssignments(result.data || []);
            }
        } catch (error) {
            console.error("Failed to load assignments");
        }
    };

    // --- Logic ---

    const getAvailableStock = (product: Product): number => {
        if (!product.stock || !selectedWarehouseId) return 0;

        // Total physical stock in warehouse
        const stockEntry = product.stock.find(
            (s) => String(s.warehouseId) === String(selectedWarehouseId)
        );
        const totalQty = stockEntry?.quantity || 0;

        // Calculate assigned quantity for this product in this warehouse
        const productAssignments = assignments.filter(
            (a) =>
                String(a.productId) === String(product._id) &&
                String(a.warehouseId) === String(selectedWarehouseId)
        );

        const assignedQty = productAssignments.reduce((sum, a) => sum + (a.quantity || 0), 0);

        return Math.max(0, totalQty - assignedQty);
    };

    const fetchSerialsForCartProduct = async (productId: string) => {
        if (!selectedWarehouseId || availableSerials[productId]) return;

        try {
            const srRes = await fetch(`/api/inventory/product-serials?productId=${productId}&warehouseId=${selectedWarehouseId}&status=In Stock&limit=1000`);
            if (srRes.ok) {
                const srData = await srRes.json();
                setAvailableSerials(prev => ({
                    ...prev,
                    [productId]: srData.data.map((s: any) => ({
                        label: s.serialNumber,
                        value: s._id.toString()
                    }))
                }));
            }
        } catch (error) {
            console.error("Failed to fetch serials:", error);
        }
    };

    const handleScan = async (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const scanVal = searchQuery.trim();
            if (!scanVal || !selectedWarehouseId) return;

            toast.loading("Scanning...", { id: "scan-toast" });
            try {
                const res = await fetch(`/api/inventory/product-serials?search=${encodeURIComponent(scanVal)}&warehouseId=${selectedWarehouseId}&status=In Stock`);
                if (res.ok) {
                    const data = await res.json();
                    const exactMatch = data.data?.find((s: any) => s.serialNumber.toLowerCase() === scanVal.toLowerCase());

                    if (exactMatch) {
                        const productId = exactMatch.productId;
                        const serialId = exactMatch._id.toString();

                        // Try to find product in current state
                        let productToAdd = products.find(p => p._id === productId);

                        if (!productToAdd) {
                            // Fetch product from backend
                            const prodRes = await fetch(`/api/inventory/products?search=${encodeURIComponent(scanVal)}&warehouseId=${selectedWarehouseId}&limit=1`);
                            if (prodRes.ok) {
                                const prodData = await prodRes.json();
                                productToAdd = prodData.data?.find((p: any) => p._id === productId);
                            }
                        }

                        if (productToAdd) {
                            const available = getAvailableStock(productToAdd);
                            if (available > 0) {
                                // Add to cart
                                setCart((prev) => {
                                    const existing = prev.find((item) => item._id === productToAdd!._id);
                                    if (existing) {
                                        if (!existing.serialIds.includes(serialId)) {
                                            toast.success(`Scanned: ${exactMatch.serialNumber}`, { id: "scan-toast" });
                                            setSearchQuery("");
                                            return prev.map(item => item._id === productToAdd!._id ? { ...item, serialIds: [...item.serialIds, serialId] } : item);
                                        }
                                        toast.error(`Serial ${exactMatch.serialNumber} already in cart`, { id: "scan-toast" });
                                        setSearchQuery("");
                                        return prev;
                                    } else {
                                        toast.success(`Added ${productToAdd!.itemName} via scan`, { id: "scan-toast" });
                                        setSearchQuery("");

                                        // Update metadata mapping for dropdown
                                        setAvailableSerials(prevSr => {
                                            const existsContext = prevSr[productToAdd!._id] || [];
                                            if (!existsContext.find((s: any) => s.value === serialId)) {
                                                return { ...prevSr, [productToAdd!._id]: [...existsContext, { label: exactMatch.serialNumber, value: serialId }] };
                                            }
                                            return prevSr;
                                        });

                                        return [...prev, { ...productToAdd!, serialIds: [serialId] }];
                                    }
                                });

                                // Load remaining serials for product in bg for manual clicks
                                fetchSerialsForCartProduct(productToAdd._id);
                                return;
                            } else {
                                toast.error(`Stock unavailable for ${productToAdd.itemName}`, { id: "scan-toast" });
                                return;
                            }
                        }
                    }
                }
                toast.error(`Serial not found or not in stock: ${scanVal}`, { id: "scan-toast" });
            } catch (error) {
                console.error("Scan error", error);
                toast.error("Error during scanning", { id: "scan-toast" });
            }
        }
    };

    const addToCart = (product: Product) => {
        const available = getAvailableStock(product);
        if (available <= 0) return;

        setCart((prev) => {
            const existing = prev.find((item) => item._id === product._id);
            if (existing) {
                return prev;
            } else {
                fetchSerialsForCartProduct(product._id);
                return [...prev, { ...product, serialIds: [] }];
            }
        });
    };

    const removeFromCart = (productId: string) => {
        setCart((prev) => prev.filter((item) => item._id !== productId));
    };

    const updateSerialSelection = (productId: string, selectedSerials: string[]) => {
        setCart((prev) => prev.map(item =>
            item._id === productId
                ? { ...item, serialIds: selectedSerials }
                : item
        ));
    };

    // --- Totals ---

    const cartTotals = useMemo(() => {
        let subtotal = 0;
        let tax = 0;

        cart.forEach((item) => {
            const quantity = item.serialIds?.length || 0;
            const itemTotal = item.price * quantity;
            // GST calculation (assuming price is exclusive or inclusive? Standard usually exclusive for POS calculations shown separately, or implied. 
            // Based on previous code: gstAmount = (price * rate) / 100. Let's assume price is base price.
            const itemTax = (itemTotal * (item.gstRate || 0)) / 100;

            subtotal += itemTotal;
            tax += itemTax;
        });

        return {
            subtotal,
            tax,
            total: subtotal + tax,
        };
    }, [cart]);

    const handleCheckout = async () => {
        if (cart.length === 0) return;

        // Ensure all cart items have selected at least 1 serial number
        const invalidItem = cart.find(item => item.serialIds.length === 0);
        if (invalidItem) {
            toast.error(`Please select serial numbers for ${invalidItem.itemName}`);
            return;
        }

        if (!selectedWarehouseId) {
            toast.error("No warehouse selected");
            return;
        }

        if (!customerPhone || customerPhone.length < 10) {
            toast.error("Valid customer phone number is required");
            return;
        }

        if (!isFarmerFound) {
            toast.error("Farmer not found. Redirecting to registration...");
            setTimeout(() => {
                router.push(`/farmer/registration?addNew=true&mobileNumber=${customerPhone}`);
            }, 1500);
            return;
        }

        setProcessing(true);
        try {
            // Prepare payload for "minus thing" (deducting stock)
            const payload = {
                warehouseId: selectedWarehouseId,
                items: cart.map(item => ({
                    productId: item._id,
                    serialIds: item.serialIds,
                    price: item.price
                })),
                totalAmount: cartTotals.total,
                type: "POS_SALE",
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim()
            };

            // TODO: Replace with actual API endpoint
            const response = await fetch("/api/inventory/pos/checkout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            const responseData = await response.json();

            if (response.ok) {
                toast.success("Order processed successfully!");

                // Store order details for printing
                setLastOrder({
                    items: cart.map(item => ({
                        productName: item.itemName,
                        sku: item.sku,
                        hsnCode: item.hsnCode,
                        serialNumbers: item.serialIds.map(sid => {
                            const sInfo = availableSerials[item._id]?.find(s => s.value === sid);
                            return sInfo ? sInfo.label : sid;
                        }),
                        quantity: item.serialIds.length,
                        price: item.price,
                        gstRate: item.gstRate || 0,
                        gstAmount: (item.price * item.serialIds.length * (item.gstRate || 0)) / 100
                    })),
                    subtotalAmount: cartTotals.subtotal,
                    taxAmount: cartTotals.tax,
                    totalAmount: cartTotals.total,
                    date: new Date(),
                    orderId: responseData.transactionId || `ORD-${Date.now().toString().slice(-6)}`,
                    warehouseName: warehouses.find(w => w._id === selectedWarehouseId)?.name,
                    soldBy: user?.fullName || user?.primaryEmailAddress?.emailAddress || "Staff"
                } as any);
                setShowInvoice(true); // Show print preview

                setCart([]);
                setCustomerName("");
                setCustomerPhone("");

                // Refresh products to update stock
                fetchProducts(selectedWarehouseId, currentPage, searchQuery);
                fetchAssignments(selectedWarehouseId); // Also refresh assignments
                setAvailableSerials({});
            } else {
                const error = await response.json();
                toast.error(error.error || "Checkout failed");
            }
        } catch (error) {
            toast.error("Something went wrong during checkout.");
            console.error(error);
        } finally {
            setProcessing(false);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    const closeInvoice = () => {
        setShowInvoice(false);
        setLastOrder(null);
    };

    // --- Render ---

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
                        <h1 className="text-base font-medium">Point of Sale</h1>
                        <div className="ml-auto flex items-center gap-2">
                            <Select
                                value={selectedWarehouseId}
                                onValueChange={setSelectedWarehouseId}
                                disabled={loading || cart.length > 0} // Lock warehouse if cart is not empty to avoid confusion
                            >
                                <SelectTrigger className="w-[280px] h-8">
                                    <SelectValue placeholder="Select Warehouse" />
                                </SelectTrigger>
                                <SelectContent>
                                    {warehouses.map((w) => (
                                        <SelectItem key={w._id} value={w._id}>{w.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button
                                variant="outline"
                                size="default"
                                onClick={() => {
                                    if (selectedWarehouseId) {
                                        fetchProducts(selectedWarehouseId, currentPage, searchQuery);
                                        fetchAssignments(selectedWarehouseId);
                                        toast.success("Refreshing inventory...");
                                    }
                                }}
                                disabled={!selectedWarehouseId || productsLoading}
                                title="Refresh Product List"
                            >
                                <RefreshCw className={`h-4 w-4 ${productsLoading ? "animate-spin" : ""}`} /> Refresh
                            </Button>
                        </div>
                    </div>
                </header>

                <div className="flex flex-1 overflow-hidden">
                    {!selectedWarehouseId ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground bg-muted/10 h-full">
                            <div className="max-w-md space-y-4">
                                <div className="p-6 rounded-full bg-background border shadow-sm w-24 h-24 mx-auto flex items-center justify-center">
                                    <Warehouse className="h-10 w-10 text-primary opacity-80" />
                                </div>
                                <h2 className="text-2xl font-semibold text-foreground">Select a Warehouse</h2>
                                <p>Please select a warehouse from the dropdown in the top right corner to initialize the Point of Sale terminal.</p>
                                <div className="pt-4">
                                    {/* Just a visual cue pointing up-right, optional */}
                                    {/* <ArrowUpRight className="h-6 w-6 mx-auto animate-bounce text-primary" /> */}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Left Panel: Product Catalog */}
                            <div className="flex-1 flex flex-col border-r h-full min-w-0">
                                {/* Search & Customer Details */}
                                <div className="py-1 px-4 bg-background backdrop-blur space-y-1">
                                    <div className="flex flex-col md:grid md:grid-cols-4 gap-2 py-2">
                                        <div className="space-y-1 md:col-span-2">
                                            <div className="relative">
                                                <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                                                <Input
                                                    type="search"
                                                    placeholder="Search products or scan barcode..."
                                                    className="pl-9 h-8"
                                                    value={searchQuery}
                                                    onChange={(e) => setSearchQuery(e.target.value)}
                                                    onKeyDown={handleScan}
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <Input
                                                placeholder="Phone Number"
                                                value={customerPhone}
                                                onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                                                className="h-8"
                                                type="tel"
                                                maxLength={10}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Input
                                                placeholder="Customer Name"
                                                value={customerName}
                                                onChange={(e) => setCustomerName(e.target.value)}
                                                className="h-8"
                                            />
                                        </div>

                                    </div>
                                </div>

                                {/* Product Table */}
                                <div className="flex-1 px-4 bg-muted/10 overflow-auto">
                                    {productsLoading ? (
                                        <div className="rounded-md border bg-background">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead className="w-[80px]">Image</TableHead>
                                                        <TableHead>Product Name</TableHead>
                                                        <TableHead>SKU</TableHead>
                                                        <TableHead>Price</TableHead>
                                                        <TableHead>Stock</TableHead>
                                                        <TableHead className="text-right">Action</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {Array.from({ length: 8 }).map((_, i) => (
                                                        <TableRow key={i}>
                                                            <TableCell>
                                                                <Skeleton className="h-12 w-12 rounded-md" />
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="space-y-2">
                                                                    <Skeleton className="h-4 w-[200px]" />
                                                                    <Skeleton className="h-3 w-[150px]" />
                                                                </div>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Skeleton className="h-4 w-[80px]" />
                                                            </TableCell>
                                                            <TableCell>
                                                                <Skeleton className="h-4 w-[60px]" />
                                                            </TableCell>
                                                            <TableCell>
                                                                <Skeleton className="h-4 w-[40px]" />
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="flex justify-end">
                                                                    <Skeleton className="h-8 w-20" />
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    ) : products.length === 0 ? (
                                        <div className="flex h-[300px] flex-col items-center justify-center text-muted-foreground gap-4">
                                            <Package className="h-12 w-12 opacity-20" />
                                            <p>No products found {searchQuery && `for "${searchQuery}"`}</p>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col h-full">
                                            <div className="rounded-md border bg-background flex-1 overflow-auto">
                                                <Table>
                                                    <TableHeader>
                                                        <TableRow>
                                                            <TableHead className="w-[80px]">Image</TableHead>
                                                            <TableHead>Product Name</TableHead>
                                                            <TableHead>SKU</TableHead>
                                                            <TableHead>Price</TableHead>
                                                            <TableHead>Stock</TableHead>
                                                            <TableHead className="text-right">Action</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {products.map((product) => {
                                                            const available = getAvailableStock(product);
                                                            const isOutOfStock = available <= 0;
                                                            const imageSrc = product.images && product.images.length > 0
                                                                ? product.images[0].url
                                                                : null;

                                                            return (
                                                                <TableRow key={product._id} className={isOutOfStock ? "opacity-60 bg-muted/50" : ""}>
                                                                    <TableCell>
                                                                        <div className="h-12 w-12 rounded-md bg-muted flex items-center justify-center overflow-hidden border">
                                                                            {imageSrc ? (
                                                                                <img
                                                                                    src={imageSrc}
                                                                                    alt={product.itemName}
                                                                                    className="h-full w-full object-cover"
                                                                                />
                                                                            ) : (
                                                                                <Package className="h-6 w-6 text-muted-foreground opacity-50" />
                                                                            )}
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell className="font-medium">
                                                                        <div className="flex flex-col">
                                                                            <span>{product.itemName}</span>
                                                                            <span className="text-xs text-muted-foreground md:hidden">{product.brand}</span>
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell className="text-muted-foreground text-sm font-mono">
                                                                        {product.sku}
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        ₹{product.price.toFixed(2)}
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <Badge variant={available > 10 ? "secondary" : available > 0 ? "outline" : "destructive"}>
                                                                            {available > 0 ? `${available} Avail` : "Out of Stock"}
                                                                        </Badge>
                                                                    </TableCell>
                                                                    <TableCell className="text-right">
                                                                        <Button
                                                                            size="sm"
                                                                            variant={isOutOfStock ? "ghost" : "default"}
                                                                            disabled={isOutOfStock}
                                                                            onClick={() => addToCart(product)}
                                                                        >
                                                                            <Plus className="h-4 w-4 mr-1" /> Add
                                                                        </Button>
                                                                    </TableCell>
                                                                </TableRow>
                                                            );
                                                        })}
                                                    </TableBody>
                                                </Table>
                                            </div>

                                            {/* Pagination Controls */}
                                            <div className="flex items-center justify-between py-4 px-2">
                                                <div className="text-xs text-muted-foreground">
                                                    Page {currentPage} of {totalPages}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                                        disabled={currentPage === 1}
                                                    >
                                                        Previous
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                                        disabled={currentPage === totalPages}
                                                    >
                                                        Next
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Right Panel: Cart */}
                            <div className="w-[400px] flex flex-col bg-background h-full shadow-xl border-l z-20">

                                <div className="p-4 border-b flex items-center justify-between bg-muted/30">
                                    <h2 className="font-semibold flex items-center gap-2">
                                        <ShoppingCart className="h-4 w-4" /> Current Sale
                                    </h2>
                                    <Badge variant="outline">{cart.length} items</Badge>
                                </div>

                                <ScrollArea className="flex-1 p-0">
                                    {cart.length === 0 ? (
                                        <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-4 p-8 text-center opacity-50">
                                            <ShoppingCart className="h-16 w-16 stroke-1" />
                                            <p>Cart is empty. Select products from the left to begin.</p>
                                        </div>
                                    ) : (
                                        <div className="divide-y">
                                            {cart.map(item => (
                                                <div key={item._id} className="p-4 hover:bg-muted/20 transition-colors">
                                                    <div className="flex justify-between gap-2 mb-2">
                                                        <span className="font-medium text-sm line-clamp-1">{item.itemName}</span>
                                                        <span className="font-bold text-sm">₹{(item.price * (item.serialIds?.length || 0)).toFixed(2)}</span>
                                                    </div>
                                                    <div className="flex flex-col gap-2 w-full mt-2">
                                                        <MultiSelect
                                                            options={availableSerials[item._id] || []}
                                                            selected={item.serialIds || []}
                                                            onChange={(selected) => updateSerialSelection(item._id, selected)}
                                                            placeholder="Select serials..."
                                                            className="w-full text-xs"
                                                        />
                                                        <div className="flex items-center justify-between text-muted-foreground text-xs mt-1">
                                                            <span>₹{item.price.toFixed(2)} x {item.serialIds?.length || 0}</span>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-6 text-destructive hover:bg-destructive/10"
                                                                onClick={() => removeFromCart(item._id)}
                                                            >
                                                                <Trash2 className="h-3 w-3 mr-1" /> Remove
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </ScrollArea>

                                <div className="p-2 border-t bg-muted/30 space-y-4">
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between text-muted-foreground">
                                            <span>Subtotal</span>
                                            <span>₹{cartTotals.subtotal.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between text-muted-foreground">
                                            <span>Tax (Approx)</span>
                                            <span>₹{cartTotals.tax.toFixed(2)}</span>
                                        </div>
                                        <Separator />
                                        <div className="flex justify-between font-bold text-lg">
                                            <span>Total</span>
                                            <span>₹{cartTotals.total.toFixed(2)}</span>
                                        </div>
                                    </div>

                                    <Button
                                        className="w-full h-12 text-md font-bold"
                                        size="lg"
                                        disabled={cart.length === 0 || processing}
                                        onClick={handleCheckout}
                                    >
                                        {processing ? (
                                            <>
                                                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Processing...
                                            </>
                                        ) : (
                                            <>
                                                <CreditCard className="mr-2 h-5 w-5" /> Checkout & Print
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {/* Print Preview Overlay */}
                {showInvoice && lastOrder && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm print:p-0 print:bg-white print:static">
                        <div className="bg-white text-black w-full max-w-2xl shadow-lg border rounded-lg overflow-hidden flex flex-col max-h-[90vh] print:max-h-none print:shadow-none print:border-none print:w-full print:max-w-none print:rounded-none">
                            {/* Actions Header (Hidden when printing) */}
                            <div className="p-4 border-b flex items-center justify-between bg-gray-50 print:hidden">
                                <h2 className="font-semibold text-lg">Invoice Preview</h2>
                                <div className="flex items-center gap-2">
                                    <Button variant="outline" onClick={async () => {
                                        if (lastOrder && companyInfo) {
                                            await generateTaxInvoice({
                                                ...lastOrder,
                                                transactionDate: lastOrder.date,
                                                _id: lastOrder.orderId || ""
                                            }, companyInfo);
                                        }
                                    }} className="gap-2">
                                        <FileText className="h-4 w-4" /> Download PDF
                                    </Button>
                                    <Button onClick={handlePrint} className="gap-2">
                                        <Printer className="h-4 w-4" /> Print
                                    </Button>
                                    <Button variant="outline" onClick={closeInvoice} size="icon">
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>

                            {/* Invoice Content */}
                            <div className="p-8 overflow-auto flex-1 print:p-0 font-mono text-sm">
                                {/* Header */}
                                <div className="text-center mb-8">
                                    <h1 className="text-2xl font-bold uppercase tracking-wider mb-2">
                                        {warehouses.find(w => w._id === selectedWarehouseId)?.name || "Store Invoice"}
                                    </h1>
                                    <div className="text-gray-500 text-xs space-y-1">
                                        {warehouses.find(w => w._id === selectedWarehouseId)?.location?.address && (
                                            <p>{warehouses.find(w => w._id === selectedWarehouseId)?.location?.address}</p>
                                        )}
                                        {warehouses.find(w => w._id === selectedWarehouseId)?.location && (
                                            <p>
                                                {warehouses.find(w => w._id === selectedWarehouseId)?.location?.city},
                                                {warehouses.find(w => w._id === selectedWarehouseId)?.location?.state}
                                            </p>
                                        )}
                                        {warehouses.find(w => w._id === selectedWarehouseId)?.contact?.phone && (
                                            <p>Tel: {warehouses.find(w => w._id === selectedWarehouseId)?.contact?.phone}</p>
                                        )}
                                    </div>
                                </div>

                                {/* Order Info */}
                                <div className="flex justify-between mb-6 pb-6 border-b border-dashed border-gray-300">
                                    <div className="space-y-1">
                                        <p className="text-gray-500 text-xs uppercase">Billed To</p>
                                        <p className="font-bold">{customerName || "Walk-in Customer"}</p>
                                        {customerPhone && <p className="text-xs">{customerPhone}</p>}
                                    </div>
                                    <div className="text-right space-y-1">
                                        <p className="text-gray-500 text-xs uppercase">Invoice Details</p>
                                        <p>No: <span className="font-bold">{lastOrder.orderId}</span></p>
                                        <p>Date: {lastOrder.date.toLocaleDateString()} {lastOrder.date.toLocaleTimeString()}</p>
                                        <p>Billed By: {user?.fullName || user?.primaryEmailAddress?.emailAddress || "Staff"}</p>
                                    </div>
                                </div>

                                {/* Items Table */}
                                <table className="w-full mb-6">
                                    <thead className="border-b-2 border-black">
                                        <tr className="text-left">
                                            <th className="py-2">Item</th>
                                            <th className="py-2 text-center">Qty</th>
                                            <th className="py-2 text-right">Price</th>
                                            <th className="py-2 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 divide-dashed">
                                        {lastOrder.items.map((item, idx) => {
                                            const qty = item.serialIds?.length || 0;
                                            return (
                                                <tr key={idx}>
                                                    <td className="py-2">
                                                        {item.itemName}
                                                        <div className="text-gray-400 text-[10px] mt-0.5 max-w-[150px] truncate leading-tight">
                                                            {(item.serialNumbers || []).join(', ')}
                                                        </div>
                                                    </td>
                                                    <td className="py-2 text-center align-top">{qty}</td>
                                                    <td className="py-2 text-right align-top">₹{item.price.toFixed(2)}</td>
                                                    <td className="py-2 text-right align-top">₹{(item.price * qty).toFixed(2)}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>

                                {/* Totals */}
                                <div className="space-y-2 border-t border-black pt-4">
                                    <div className="flex justify-between">
                                        <span>Subtotal</span>
                                        <span>₹{lastOrder.subtotalAmount.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-500">
                                        <span>Tax</span>
                                        <span>₹{lastOrder.taxAmount.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between font-bold text-lg border-t border-dashed border-gray-300 pt-2 mt-2">
                                        <span>Grand Total</span>
                                        <span>₹{lastOrder.totalAmount.toFixed(2)}</span>
                                    </div>
                                </div>

                                {/* Footer */}
                                <div className="mt-12 text-center text-xs text-gray-400">
                                    <p>Thank you for your business!</p>
                                    <p>Please visit again.</p>
                                </div>
                            </div>
                        </div>
                        {/* Print Styles */}
                        <style jsx global>{`
                            @media print {
                                body * {
                                    visibility: hidden;
                                }
                                .fixed.inset-0.z-50, .fixed.inset-0.z-50 * {
                                    visibility: visible;
                                }
                                .fixed.inset-0.z-50 {
                                    position: absolute;
                                    left: 0;
                                    top: 0;
                                    width: 100%;
                                    height: 100%;
                                    background: white;
                                }
                            }
                        `}</style>
                    </div>
                )}
            </SidebarInset>
        </SidebarProvider >
    );
}
