"use client";

import React, { useEffect, useState, useCallback } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { User, Phone, Package, Calendar, ShoppingCart, History, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LayoutWrapper } from "@/components/layout-wrapper";

interface PurchaseItem {
    sku: string;
    productName: string;
    quantity: number;
    serialNumbers?: string[];
}

interface PurchaseEntry {
    transactionId: string;
    date: string | Date;
    totalAmount: number;
    items: PurchaseItem[];
}

interface Customer {
    _id: string;
    name: string;
    phone: string;
    purchases: PurchaseEntry[];
    createdAt: string;
    updatedAt: string;
}

export default function CustomersPage() {
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);

    // Filter/Pagination States
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const limit = 10;

    const fetchCustomers = useCallback(async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: page.toString(),
                limit: limit.toString(),
                search: searchQuery
            });

            const res = await fetch(`/api/inventory/customers?${params.toString()}`);
            if (res.ok) {
                const data = await res.json();
                setCustomers(data.data || []);
                setTotalPages(data.pagination.totalPages || 1);
                setTotal(data.pagination.total || 0);
            }
        } catch (error) {
            toast.error("Failed to load customers");
        } finally {
            setLoading(false);
        }
    }, [page, searchQuery]);

    useEffect(() => {
        fetchCustomers();
    }, [fetchCustomers]);

    const handleRowClick = (customer: Customer) => {
        setSelectedCustomer(customer);
        setSheetOpen(true);
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        fetchCustomers();
    };

    const columns: ColumnDef<Customer>[] = [
        {
            accessorKey: "name",
            header: "Customer Name",
            cell: ({ row }) => (
                <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="h-4 w-4 text-primary" />
                    </div>
                    <span className="font-medium text-foreground">{row.original.name || "Unknown"}</span>
                </div>
            )
        },
        {
            accessorKey: "phone",
            header: "Phone Number",
            cell: ({ row }) => (
                <div className="flex items-center gap-2 font-mono text-sm text-muted-foreground">
                    <Phone className="h-3 w-3" /> {row.original.phone}
                </div>
            )
        },
        {
            id: "orders",
            header: "Total Orders",
            cell: ({ row }) => (
                <Badge variant="secondary" className="px-2">
                    {row.original.purchases?.length || 0} Orders
                </Badge>
            )
        },
        {
            id: "totalSpent",
            header: "Total Spent",
            cell: ({ row }) => {
                const total = row.original.purchases?.reduce((acc, p) => acc + (p.totalAmount || 0), 0) || 0;
                return (
                    <div className="font-bold text-primary">
                        ₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                );
            }
        },
        {
            accessorKey: "updatedAt",
            header: "Last Activity",
            cell: ({ row }) => (
                <div className="flex items-center gap-2 text-muted-foreground text-xs italic">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(row.original.updatedAt), 'MMM dd, yyyy')}
                </div>
            )
        }
    ];

    return (
        <LayoutWrapper title="Customer List">
            <DataTable
                columns={columns}
                data={customers}
                loading={loading}
                onRowClick={handleRowClick}
                customSearch={
                    <form onSubmit={handleSearch} className="flex items-center gap-2">
                        <div className="relative">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search by name or phone..."
                                className="pl-9 w-[280px] bg-background"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                        <Button type="submit" variant="secondary">Search</Button>
                    </form>
                } />

            {/* Server-Side Pagination Controls */}
            {totalPages > 1 && (
                <div className="flex items-center justify-center gap-4 py-4">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={page === 1 || loading}
                        className="gap-1"
                    >
                        <ChevronLeft className="h-4 w-4" /> Previous
                    </Button>
                    <div className="flex items-center gap-2">
                        {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                            const pageNum = i + 1; // Simplified for now
                            return (
                                <Button
                                    key={pageNum}
                                    variant={page === pageNum ? "default" : "ghost"}
                                    size="sm"
                                    onClick={() => setPage(pageNum)}
                                    className="w-8 h-8 p-0"
                                >
                                    {pageNum}
                                </Button>
                            )
                        })}
                        {totalPages > 5 && <span className="text-muted-foreground">...</span>}
                        {totalPages > 5 && (
                            <Button
                                variant={page === totalPages ? "default" : "ghost"}
                                size="sm"
                                onClick={() => setPage(totalPages)}
                                className="w-8 h-8 p-0"
                            >
                                {totalPages}
                            </Button>
                        )}
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                        disabled={page === totalPages || loading}
                        className="gap-1"
                    >
                        Next <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            )}

            {/* Customer Purchase History Sheet */}
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetContent side="right" className="w-full sm:max-w-lg p-0 h-full flex flex-col">
                    {selectedCustomer && (
                        <>
                            <SheetHeader className="border-b">
                                <div className="flex items-center gap-4">
                                    <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center">
                                        <User className="h-4 w-4 text-muted-foreground" />
                                    </div>
                                    <div>
                                        <SheetTitle className="text-sm font-semibold">{selectedCustomer.name}</SheetTitle>
                                        <SheetDescription className="flex items-center gap-2">
                                            <Phone className="h-3 w-3" /> {selectedCustomer.phone}
                                        </SheetDescription>
                                    </div>
                                </div>
                            </SheetHeader>
                            <ScrollArea className="h-full overflow-y-auto">
                                <div className="p-4 space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="p-2 rounded-xl bg-muted/30 border space-y-1">
                                            <span className="text-[10px] font-bold text-muted-foreground uppercase opacity-70">Total Orders</span>
                                            <p className="text-lg font-black text-primary">{selectedCustomer.purchases?.length || 0}</p>
                                        </div>
                                        <div className="p-2 rounded-xl bg-muted/30 border space-y-1">
                                            <span className="text-[10px] font-bold text-muted-foreground uppercase opacity-70">Total Lifetime Value</span>
                                            <p className="text-lg font-black text-primary">
                                                ₹{selectedCustomer.purchases?.reduce((acc, p) => acc + (p.totalAmount || 0), 0).toLocaleString('en-IN')}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <h3 className="text-sm flex items-center gap-2">
                                            <ShoppingCart className="h-4 w-4" /> Transaction History
                                        </h3>

                                        {selectedCustomer.purchases && selectedCustomer.purchases.length > 0 ? (
                                            <div className="space-y-4">
                                                {selectedCustomer.purchases
                                                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                                                    .map((purchase, idx) => (
                                                        <div key={purchase.transactionId || idx} className="rounded-xl border bg-background overflow-hidden">
                                                            <div className="bg-muted/50 p-3 flex justify-between items-center border-b">
                                                                <div className="flex flex-col">
                                                                    <span className="text-xs font-bold text-foreground flex items-center gap-1">
                                                                        <Calendar className="h-3 w-3" /> {format(new Date(purchase.date), 'MMMM dd, yyyy')}
                                                                    </span>
                                                                    <span className="text-[10px] text-muted-foreground font-mono">
                                                                        {format(new Date(purchase.date), 'hh:mm a')} • {purchase.transactionId?.toString().slice(-8).toUpperCase() || "ORD-0000"}
                                                                    </span>
                                                                </div>
                                                                <Badge className="font-bold bg-primary/10 text-primary border-primary/20">
                                                                    ₹{purchase.totalAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                </Badge>
                                                            </div>
                                                            <div className="p-3 space-y-3">
                                                                {purchase.items?.map((item, i) => (
                                                                    <div key={i} className="flex justify-between items-start gap-4">
                                                                        <div className="flex-1 space-y-1">
                                                                            <p className="text-xs font-bold leading-none">{item.productName}</p>
                                                                            <div className="flex flex-wrap gap-1">
                                                                                <Badge variant="outline" className="text-[9px] h-4 py-0 font-mono text-muted-foreground">
                                                                                    {item.sku || 'N/A'}
                                                                                </Badge>
                                                                                <span className="text-[10px] text-muted-foreground whitespace-nowrap">x {item.quantity}</span>
                                                                            </div>
                                                                            {item.serialNumbers && item.serialNumbers.length > 0 && (
                                                                                <div className="pt-1 flex flex-wrap gap-1">
                                                                                    {item.serialNumbers.map(sn => (
                                                                                        <span key={sn} className="text-[8px] bg-primary/5 text-primary/80 px-1 rounded font-mono border border-primary/10">
                                                                                            {sn}
                                                                                        </span>
                                                                                    ))}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    ))}
                                            </div>
                                        ) : (
                                            <div className="text-center py-20 bg-muted/20 rounded-xl border border-dashed text-muted-foreground">
                                                <Package className="h-10 w-10 mx-auto mb-2 opacity-20" />
                                                <p className="text-sm">No transaction history available.</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </ScrollArea>
                        </>
                    )}
                </SheetContent>
            </Sheet>
        </LayoutWrapper>
    );
}
