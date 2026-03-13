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
import MultiSelect from "@/components/ui/multi-select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { generateTaxInvoice } from "@/lib/invoice-utils";
import {
    Search,
    ShoppingCart,
    Trash2,
    Plus,
    Loader2,
    Package,
    RefreshCw,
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

// --- Types ---

interface Product {
    productId: string;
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
    warehouseId: string;
    quantity: number; // Assigned quantity
    serialNumbers: string[];
    serialIds: string[];
}

interface CartItem extends Product {
    selectedSerialIds: string[];
}

// --- Component ---

export default function UserPOSPage() {
    // State
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [cart, setCart] = useState<CartItem[]>([]);
    const [processing, setProcessing] = useState(false);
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
        soldBy?: string;
    } | null>(null);

    const { user } = useUser();

    // --- Data Fetching ---

    useEffect(() => {
        fetchAssignedProducts();
        fetchCompanyInfo();
    }, []);

    const fetchAssignedProducts = async () => {
        try {
            setLoading(true);
            const res = await fetch("/api/inventory/pos/user-checkout");
            if (res.ok) {
                const data = await res.json();
                setProducts(data.data || []);
            }
        } catch (error) {
            toast.error("Failed to load assigned products");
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

    // --- Logic ---

    const filteredProducts = products.filter(p =>
        p.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.serialNumbers.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const addToCart = (product: Product) => {
        setCart((prev) => {
            const existing = prev.find((item) => item.productId === product.productId);
            if (existing) {
                return prev;
            } else {
                return [...prev, { ...product, selectedSerialIds: [] }];
            }
        });
    };

    const removeFromCart = (productId: string) => {
        setCart((prev) => prev.filter((item) => item.productId !== productId));
    };

    const updateSerialSelection = (productId: string, selectedSerials: string[]) => {
        setCart((prev) => prev.map(item =>
            item.productId === productId
                ? { ...item, selectedSerialIds: selectedSerials }
                : item
        ));
    };

    // --- Totals ---

    const cartTotals = useMemo(() => {
        let subtotal = 0;
        let tax = 0;

        cart.forEach((item) => {
            const quantity = item.selectedSerialIds?.length || 0;
            const itemTotal = item.price * quantity;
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
        const invalidItem = cart.find(item => item.selectedSerialIds.length === 0);
        if (invalidItem) {
            toast.error(`Please select serial numbers for ${invalidItem.itemName}`);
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
            const payload = {
                items: cart.map(item => ({
                    productId: item.productId,
                    serialIds: item.selectedSerialIds,
                    price: item.price
                })),
                totalAmount: cartTotals.total,
                type: "USER_POS_SALE",
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim()
            };

            const response = await fetch("/api/inventory/pos/user-checkout", {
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
                        serialNumbers: item.selectedSerialIds.map(id => item.serialNumbers[item.serialIds.indexOf(id)]),
                        quantity: item.selectedSerialIds.length,
                        price: item.price,
                        gstRate: item.gstRate || 0,
                        gstAmount: (item.price * item.selectedSerialIds.length * (item.gstRate || 0)) / 100
                    })),
                    subtotalAmount: cartTotals.subtotal,
                    taxAmount: cartTotals.tax,
                    totalAmount: cartTotals.total,
                    date: new Date(),
                    orderId: responseData.transactionId || `ORD-${Date.now().toString().slice(-6)}`,
                    soldBy: user?.fullName || user?.primaryEmailAddress?.emailAddress || "Staff"
                } as any);
                setShowInvoice(true);

                setCart([]);
                setCustomerName("");
                setCustomerPhone("");

                fetchAssignedProducts();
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
                <header className="flex h-(--header-height) shrink-0 items-center justify-between gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height) px-4">
                    <div className="flex items-center gap-1 lg:gap-2">
                        <SidebarTrigger className="-ml-1" />
                        <Separator
                            orientation="vertical"
                            className="mx-2 data-[orientation=vertical]:h-4"
                        />
                        <h1 className="text-base font-medium">Point of Sale - User</h1>
                    </div>
                    <Button
                        variant="outline"
                        size="default"
                        onClick={fetchAssignedProducts}
                        disabled={loading}
                        title="Refresh Assigned Inventory"
                    >
                        <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} /> Refresh
                    </Button>
                </header>

                <div className="flex flex-1 overflow-hidden">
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
                                            placeholder="Search assigned products..."
                                            className="pl-9 h-8"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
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
                            {loading ? (
                                <div className="rounded-md border bg-background">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-[80px]">Image</TableHead>
                                                <TableHead>Product Name</TableHead>
                                                <TableHead>SKU</TableHead>
                                                <TableHead>Price</TableHead>
                                                <TableHead>Available</TableHead>
                                                <TableHead className="text-right">Action</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {Array.from({ length: 8 }).map((_, i) => (
                                                <TableRow key={i}>
                                                    <TableCell><Skeleton className="h-12 w-12 rounded-md" /></TableCell>
                                                    <TableCell><Skeleton className="h-4 w-[200px]" /></TableCell>
                                                    <TableCell><Skeleton className="h-4 w-[80px]" /></TableCell>
                                                    <TableCell><Skeleton className="h-4 w-[60px]" /></TableCell>
                                                    <TableCell><Skeleton className="h-4 w-[40px]" /></TableCell>
                                                    <TableCell><div className="flex justify-end"><Skeleton className="h-8 w-20" /></div></TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            ) : filteredProducts.length === 0 ? (
                                <div className="flex h-[300px] flex-col items-center justify-center text-muted-foreground gap-4">
                                    <Package className="h-12 w-12 opacity-20" />
                                    <p>No assigned products found {searchQuery && `for "${searchQuery}"`}</p>
                                </div>
                            ) : (
                                <div className="rounded-md border bg-background flex-1 overflow-auto shadow-sm">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-[80px]">Image</TableHead>
                                                <TableHead>Product Name</TableHead>
                                                <TableHead>SKU</TableHead>
                                                <TableHead>Price</TableHead>
                                                <TableHead>Available</TableHead>
                                                <TableHead className="text-right">Action</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredProducts.map((product) => {
                                                const isInCart = cart.some(c => c.productId === product.productId);
                                                const imageSrc = product.images && product.images.length > 0 ? product.images[0].url : null;

                                                return (
                                                    <TableRow key={product.productId} className={isInCart ? "bg-primary/5" : ""}>
                                                        <TableCell>
                                                            <div className="h-12 w-12 rounded-md bg-muted flex items-center justify-center overflow-hidden border">
                                                                {imageSrc ? (
                                                                    <img src={imageSrc} alt={product.itemName} className="h-full w-full object-cover" />
                                                                ) : (
                                                                    <Package className="h-6 w-6 text-muted-foreground opacity-50" />
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="font-medium">
                                                            <div className="flex flex-col">
                                                                <span>{product.itemName}</span>
                                                                <span className="text-[10px] text-muted-foreground uppercase tracking-tight">{product.brand}</span>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-muted-foreground text-sm font-mono">{product.sku}</TableCell>
                                                        <TableCell className="font-bold">₹{product.price.toFixed(2)}</TableCell>
                                                        <TableCell>
                                                            <Badge variant="outline">{product.quantity} Assigned</Badge>
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <Button
                                                                size="sm"
                                                                variant={isInCart ? "ghost" : "default"}
                                                                disabled={isInCart}
                                                                onClick={() => addToCart(product)}
                                                            >
                                                                {isInCart ? "In Cart" : <><Plus className="h-3 w-3 mr-1" /> Add</>}
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Panel: Cart */}
                    <div className="w-[400px] flex flex-col bg-background h-full shadow-xl border-l z-20">
                        <div className="p-4 border-b flex items-center justify-between bg-muted/30">
                            <h2 className="font-semibold flex items-center gap-2">
                                <ShoppingCart className="h-4 w-4 text-primary" /> Current Sale
                            </h2>
                            <Badge variant="outline">{cart.length} items</Badge>
                        </div>

                        <ScrollArea className="flex-1 p-0">
                            {cart.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-4 p-8 text-center opacity-50">
                                    <ShoppingCart className="h-16 w-16 stroke-1" />
                                    <p>Cart is empty. Select assigned products to begin.</p>
                                </div>
                            ) : (
                                <div className="divide-y">
                                    {cart.map(item => (
                                        <div key={item.productId} className="p-4 hover:bg-muted/20 transition-colors">
                                            <div className="flex justify-between gap-2 mb-2">
                                                <span className="font-medium text-sm line-clamp-1">{item.itemName}</span>
                                                <span className="font-bold text-sm">₹{(item.price * item.selectedSerialIds.length).toFixed(2)}</span>
                                            </div>
                                            <div className="flex flex-col gap-2 w-full mt-2">
                                                <label className="text-[10px] font-bold text-muted-foreground uppercase">Select Serials</label>
                                                <MultiSelect
                                                    options={item.serialIds.map(id => ({
                                                        label: item.serialNumbers[item.serialIds.indexOf(id)],
                                                        value: id
                                                    }))}
                                                    selected={item.selectedSerialIds}
                                                    onChange={(selected) => updateSerialSelection(item.productId, selected)}
                                                    placeholder="Select serials..."
                                                    className="w-full text-xs"
                                                />
                                                <div className="flex items-center justify-between text-muted-foreground text-xs mt-1">
                                                    <span>₹{item.price.toFixed(2)} x {item.selectedSerialIds.length}</span>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-6 text-destructive hover:bg-destructive/10"
                                                        onClick={() => removeFromCart(item.productId)}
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

                        <div className="p-6 border-t bg-muted/30 space-y-4">
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm text-muted-foreground">
                                    <span>Subtotal</span>
                                    <span>₹{cartTotals.subtotal.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-sm text-muted-foreground">
                                    <span>Tax (Estimated)</span>
                                    <span>₹{cartTotals.tax.toFixed(2)}</span>
                                </div>
                                <Separator />
                                <div className="flex justify-between items-baseline pt-2">
                                    <span className="font-bold text-muted-foreground">Grand Total</span>
                                    <span className="text-3xl font-black text-primary">₹{cartTotals.total.toFixed(2)}</span>
                                </div>
                            </div>

                            <Button
                                className="w-full h-14 text-lg font-black shadow-lg"
                                size="lg"
                                disabled={cart.length === 0 || processing}
                                onClick={handleCheckout}
                            >
                                {processing ? (
                                    <><Loader2 className="mr-3 h-6 w-6 animate-spin" /> Processing...</>
                                ) : (
                                    "COMPLETE TRANSACTION"
                                )}
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Print Invoice Modal (Re-used from original but styled for consistency) */}
                {showInvoice && lastOrder && (
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-white text-black w-full max-w-lg p-10 rounded-xl shadow-2xl relative overflow-hidden print:p-0 print:shadow-none print:rounded-none">
                            <div className="absolute top-0 inset-x-0 h-2 bg-primary print:hidden" />
                            <Button variant="ghost" size="icon" className="absolute right-4 top-4 print:hidden" onClick={closeInvoice}>
                                <X className="h-6 w-6" />
                            </Button>
                            <div className="text-center space-y-3 pb-8 border-b">
                                <h1 className="text-3xl font-black italic tracking-tighter text-primary">Drone Destination Ltd.</h1>
                                <p className="text-lg font-bold uppercase tracking-widest border-y py-1">Tax Invoice (POS)</p>
                                <div className="flex justify-between text-xs pt-2">
                                    <p><strong>DATE:</strong> {lastOrder.date.toLocaleDateString()}</p>
                                    <p><strong>TIME:</strong> {lastOrder.date.toLocaleTimeString()}</p>
                                </div>
                            </div>
                            <div className="py-6 space-y-6">
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div className="space-y-1">
                                        <p className="text-[10px] text-muted-foreground font-bold uppercase">Customer</p>
                                        <p className="font-bold">{customerName || "Walking Customer"}</p>
                                        <p className="text-muted-foreground">{customerPhone || "N/A"}</p>
                                    </div>
                                    <div className="space-y-1 text-right">
                                        <p className="text-[10px] text-muted-foreground font-bold uppercase">Order ID</p>
                                        <p className="font-mono font-bold">{lastOrder.orderId}</p>
                                        <p className="text-xs bg-primary/10 px-2 py-0.5 rounded inline-block font-bold">PAID</p>
                                    </div>
                                </div>
                                <div className="border rounded-lg overflow-hidden">
                                    <Table>
                                        <TableHeader className="bg-muted">
                                            <TableRow>
                                                <TableHead className="text-black font-bold h-8">DESCRIPTION</TableHead>
                                                <TableHead className="text-black font-bold text-right h-8">QTY</TableHead>
                                                <TableHead className="text-black font-bold text-right h-8">TOTAL</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody className="text-xs">
                                            {lastOrder.items.map((item, i) => (
                                                <TableRow key={i}>
                                                    <TableCell className="py-2">
                                                        <div className="font-bold">{item.itemName}</div>
                                                        <div className="text-[9px] text-muted-foreground truncate w-48 font-mono">
                                                            {(item.serialNumbers || []).join(", ")}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right">{item.selectedSerialIds.length}</TableCell>
                                                    <TableCell className="text-right font-bold">₹{(item.price * item.selectedSerialIds.length).toFixed(2)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                                <div className="space-y-2 text-right border-t pt-4">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-muted-foreground">Subtotal</span>
                                        <span>₹{lastOrder.subtotalAmount.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-muted-foreground">GST</span>
                                        <span>₹{lastOrder.taxAmount.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between items-center bg-muted p-4 rounded-lg mt-4">
                                        <span className="text-sm font-black uppercase">Total Payable</span>
                                        <span className="text-2xl font-black">₹{lastOrder.totalAmount.toFixed(2)}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex gap-4 print:hidden">
                                <Button variant="outline" className="flex-1 h-12 gap-2" onClick={async () => {
                                    if (lastOrder && companyInfo) {
                                        await generateTaxInvoice({
                                            ...lastOrder,
                                            transactionDate: lastOrder.date,
                                            _id: lastOrder.orderId || ""
                                        }, companyInfo);
                                    }
                                }}>
                                    <FileText className="h-5 w-5" /> DOWNLOAD PDF
                                </Button>
                                <Button className="flex-1 h-12 font-bold" onClick={() => window.print()}><Printer className="mr-2 h-5 w-5" /> PRINT</Button>
                                <Button variant="outline" className="flex-1 h-12" onClick={closeInvoice}>CONTINUE</Button>
                            </div>
                        </div>
                    </div>
                )}
            </SidebarInset>
        </SidebarProvider>
    );
}
