"use client";

import { useEffect, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, Eye, RefreshCw, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetClose, SheetFooter } from "@/components/ui/sheet";
import { LayoutWrapper } from "@/components/layout-wrapper";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { generateTaxInvoice } from "@/lib/invoice-utils";

function formatDate(dateString: string) {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function SalesPage() {
    const [transactions, setTransactions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [search, setSearch] = useState("");

    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>("all");
    const [companyInfo, setCompanyInfo] = useState<any>(null);

    const [selectedTxForItems, setSelectedTxForItems] = useState<any>(null);

    const limits = 15;

    useEffect(() => {
        fetchWarehouses();
        fetchCompanyInfo();
    }, []);

    useEffect(() => {
        const fetchTxsTimer = setTimeout(() => {
            fetchTransactions();
        }, 400);

        return () => clearTimeout(fetchTxsTimer);
    }, [page, search, selectedWarehouseId]);

    const fetchWarehouses = async () => {
        try {
            const res = await fetch("/api/inventory/warehouses");
            if (res.ok) {
                const data = await res.json();
                setWarehouses(data.data || []);
            }
        } catch (error) {
            console.error(error);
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

    const fetchTransactions = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set("page", String(page));
            params.set("limit", String(limits));
            if (search) params.set("search", search);
            if (selectedWarehouseId !== "all") params.set("warehouseId", selectedWarehouseId);

            const res = await fetch(`/api/inventory/sales?${params.toString()}`);
            if (res.ok) {
                const data = await res.json();
                setTransactions(data.data || []);
                setTotalPages(data.pagination?.totalPages || 1);
            }
        } catch (error) {
            toast.error("Failed to load sales data");
        } finally {
            setLoading(false);
        }
    };

    const downloadReceipt = async () => {
        if (!selectedTxForItems || !companyInfo) {
            if (!companyInfo) toast.error("Company information not loaded.");
            return;
        }

        try {
            await generateTaxInvoice(selectedTxForItems, companyInfo);
            toast.success("Invoice generated successfully");
        } catch (error) {
            console.error("Error generating invoice:", error);
            toast.error("Failed to generate invoice");
        }
    };

    const columns: ColumnDef<any>[] = [
        {
            accessorKey: "transactionDate",
            header: "Date",
            cell: ({ row }) => (
                <div className="text-muted-foreground">{formatDate(row.original.transactionDate)}</div>
            ),
        },
        {
            id: "customer",
            header: "Customer",
            cell: ({ row }) => (
                <div>
                    <div className="font-semibold">{row.original.customerName || "Walk-in Customer"}</div>
                    {row.original.customerPhone && <div className="text-xs text-muted-foreground">{row.original.customerPhone}</div>}
                </div>
            )
        },
        {
            accessorKey: "warehouseName",
            header: "Location",
            cell: ({ row }) => <Badge variant="outline">{row.original.warehouseName}</Badge>
        },
        {
            accessorKey: "soldBy",
            header: "Sold By",
            cell: ({ row }) => <div className="text-xs text-muted-foreground">{row.original.soldBy}</div>
        },
        {
            accessorKey: "totalAmount",
            header: "Total (₹)",
            cell: ({ row }) => <div className="font-bold text-green-700">₹{parseFloat(row.original.totalAmount).toFixed(2)}</div>
        },
        {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => (
                <div className="flex justify-end">
                    <Button size="sm" variant="ghost" onClick={() => setSelectedTxForItems(row.original)} title="View Receipt Data">
                        <Eye className="h-4 w-4 mr-1" /> View {row.original.items?.length || 0} Items
                    </Button>
                </div>
            )
        }
    ];

    return (
        <LayoutWrapper title="POS Transactions">
            <DataTable
                columns={columns}
                data={transactions}
                loading={loading}
                customSearch={
                    <div className="flex flex-col sm:flex-row items-center gap-2 w-full max-w-xl">
                        <div className="relative flex-1 w-full">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search by Name, Phone, Email..."
                                value={search}
                                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                                className="pl-8 w-full"
                            />
                        </div>
                        <Select value={selectedWarehouseId} onValueChange={(val) => { setSelectedWarehouseId(val); setPage(1); }}>
                            <SelectTrigger className="w-full sm:w-[200px] shrink-0">
                                <SelectValue placeholder="All Warehouses" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Warehouses</SelectItem>
                                {warehouses.map((w: any) => (
                                    <SelectItem key={w._id} value={w._id}>{w.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                }
                leftActions={
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            onClick={() => fetchTransactions()}
                            disabled={loading}
                            title="Refresh Sales"
                        >
                            <RefreshCw className={`mr-2 h-4 w-4 shrink-0 ${loading ? "animate-spin" : ""}`} />
                            Refresh
                        </Button>
                    </div>
                }
            />
            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                    <p className="text-sm text-muted-foreground">
                        Page {page} of {totalPages}
                    </p>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            disabled={page === 1 || loading}
                        >
                            Previous
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            disabled={page === totalPages || loading}
                        >
                            Next
                        </Button>
                    </div>
                </div>
            )}
            {/* View Products Trx Sheet */}
            <Sheet open={!!selectedTxForItems} onOpenChange={(v) => !v && setSelectedTxForItems(null)}>
                <SheetContent className="sm:max-w-xl overflow-y-auto w-full">
                    <SheetHeader className="border-b">
                        <SheetTitle className="flex justify-between items-center pr-4">
                            Sales Transaction Details
                        </SheetTitle>
                        <SheetDescription>
                            Review breakdown of customer receipt, serial numbers, and totals.
                        </SheetDescription>
                    </SheetHeader>
                    <div className="space-y-4 px-4">
                        <div className="grid grid-cols-2 text-sm max-w-sm mb-4">
                            <span className="text-muted-foreground">Date</span>
                            <span className="font-medium">{formatDate(selectedTxForItems?.transactionDate)}</span>
                            <span className="text-muted-foreground">Total Paid:</span>
                            <span className="font-bold text-green-700">₹{parseFloat(selectedTxForItems?.totalAmount || "0").toFixed(2)}</span>
                        </div>

                        <h4 className="font-medium border-b pb-2">Purchased Items & Serials</h4>
                        {selectedTxForItems?.items?.length > 0 ? (
                            <div className="rounded-lg border overflow-hidden bg-zinc-50/50">
                                <Table className="text-sm">
                                    <TableHeader>
                                        <TableRow className="bg-muted/50 hover:bg-muted/50">
                                            <TableHead>Product Name</TableHead>
                                            <TableHead>Qty</TableHead>
                                            <TableHead className="text-right">Serials</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {selectedTxForItems.items.map((it: any, i: number) => (
                                            <TableRow key={i}>
                                                <TableCell className="font-medium align-top">{it.productName}</TableCell>
                                                <TableCell className="align-top font-bold">{it.quantity}</TableCell>
                                                <TableCell className="text-right align-top">
                                                    <div className="flex flex-col space-y-1 items-end">
                                                        {(it.serialNumbers || it.serialIds)?.map((sid: string, idx: number) => {
                                                            const isLegacy = !it.serialNumbers;
                                                            const displayLabel = isLegacy ? `PID-${sid.substring(0, 8)}...` : sid;
                                                            return (
                                                                <Badge key={idx} variant="secondary" className="font-mono text-[9px] w-fit">
                                                                    {displayLabel}
                                                                </Badge>
                                                            );
                                                        })}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground italic">No products found for this receipt.</p>
                        )}
                    </div>
                    <SheetFooter className="border-t">
                        <Button onClick={downloadReceipt}>
                            <Download className="h-4 w-4 mr-2" /> Download Receipt
                        </Button>
                        <SheetClose asChild>
                            <Button variant="outline">Close</Button>
                        </SheetClose>
                    </SheetFooter>
                </SheetContent>
            </Sheet>
        </LayoutWrapper>
    );
}
