"use client";

import { useState, useEffect } from "react";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
    Users,
    ChevronRight,
    ArrowLeft,
    Loader2,
    Package,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface EmployeeSummary {
    employeeId: string;
    employeeName: string;
    employeeCode: string;
    employeeEmail: string;
    totalAssignedQty: number;
    uniqueProductCount: number;
    assignmentCount: number;
}

interface AssignmentDetail {
    _id: string;
    quantity: number;
    assignedDate: string;
    productName: string;
    sku: string;
    price: number;
    productId: string;
}

export function AssignmentStats() {
    const [open, setOpen] = useState(false);
    const [selectedEmployee, setSelectedEmployee] = useState<EmployeeSummary | null>(
        null
    );
    const [summaryData, setSummaryData] = useState<EmployeeSummary[]>([]);
    const [detailData, setDetailData] = useState<AssignmentDetail[]>([]);
    const [loading, setLoading] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);

    useEffect(() => {
        if (open && !selectedEmployee) {
            fetchSummary();
        }
    }, [open, selectedEmployee]);

    useEffect(() => {
        if (selectedEmployee) {
            fetchDetail(selectedEmployee.employeeId);
        }
    }, [selectedEmployee]);

    const fetchSummary = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/inventory/dashboard/assignments");
            if (res.ok) {
                const data = await res.json();
                setSummaryData(data.data || []);
            }
        } catch (error) {
            console.error("Failed to fetch assignments summary", error);
        } finally {
            setLoading(false);
        }
    };

    const fetchDetail = async (employeeId: string) => {
        setDetailLoading(true);
        try {
            const res = await fetch(
                `/api/inventory/dashboard/assignments?employeeId=${employeeId}`
            );
            if (res.ok) {
                const data = await res.json();
                setDetailData(data.data || []);
            }
        } catch (error) {
            console.error("Failed to fetch assignment details", error);
        } finally {
            setDetailLoading(false);
        }
    };

    const getInitials = (name: string) => {
        return name
            ?.split(" ")
            .map((n) => n[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
    };

    return (
        <Sheet open={open} onOpenChange={(val) => {
            setOpen(val);
            if (!val) setSelectedEmployee(null);
        }}>
            <SheetTrigger asChild>
                <Button variant="outline" className="gap-2">
                    <Users className="h-4 w-4" />
                    View Assignments
                </Button>
            </SheetTrigger>
            <SheetContent className="max-w-xl flex flex-col h-full bg-background border-l shadow-2xl transition-all">
                {!selectedEmployee ? (
                    <>
                        <SheetHeader className="pb-4 border-b">
                            <SheetTitle className="text-xl">Assigned Employees</SheetTitle>
                            <SheetDescription>
                                Staff members currently holding inventory stock.
                            </SheetDescription>
                        </SheetHeader>
                        <div className="flex-1 overflow-hidden flex flex-col px-4">
                            {loading ? (
                                <div className="flex h-40 items-center justify-center">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : summaryData.length === 0 ? (
                                <div className="text-center py-12 flex flex-col items-center gap-3">
                                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                                        <Users className="h-6 w-6 text-muted-foreground" />
                                    </div>
                                    <div className="text-muted-foreground">
                                        No active assignments found.
                                    </div>
                                </div>
                            ) : (
                                <div className="flex-1 overflow-y-auto pr-2 space-y-2">
                                    {summaryData.map((item) => (
                                        <div
                                            key={item.employeeId}
                                            className="flex items-center gap-4 p-3 rounded-lg border bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer group"
                                            onClick={() => setSelectedEmployee(item)}
                                        >
                                            <Avatar className="h-10 w-10 border">
                                                <AvatarFallback className="bg-primary/10 text-primary">{getInitials(item.employeeName)}</AvatarFallback>
                                            </Avatar>
                                            <div className="flex-1 min-w-0">
                                                <div className="font-medium truncate">{item.employeeName}</div>
                                                <div className="text-xs text-muted-foreground truncate">{item.employeeCode} &middot; {item.employeeEmail}</div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <div className="text-right">
                                                    <div className="text-sm font-bold">{item.totalAssignedQty}</div>
                                                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Items</div>
                                                </div>
                                                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <>
                        <SheetHeader className="pb-4 border-b">
                            <div className="flex items-center gap-2 mb-2">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 -ml-2 rounded-full"
                                    onClick={() => setSelectedEmployee(null)}
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                </Button>
                                <SheetTitle>Employee Details</SheetTitle>
                            </div>
                            <div className="flex items-center gap-3">
                                <Avatar className="h-12 w-12 border">
                                    <AvatarFallback className="bg-primary/10 text-primary text-lg">{getInitials(selectedEmployee.employeeName)}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <div className="font-bold text-lg leading-none">{selectedEmployee.employeeName}</div>
                                    <div className="text-sm text-muted-foreground mt-1">{selectedEmployee.employeeCode}</div>
                                </div>
                            </div>
                        </SheetHeader>
                        <div className="flex-1 overflow-hidden flex flex-col mt-4">
                            <div className="flex items-center justify-between mb-4 px-1">
                                <h3 className="font-medium text-sm text-muted-foreground">Assigned Products</h3>
                                <Badge variant="outline">{detailData.length} Products</Badge>
                            </div>

                            {detailLoading ? (
                                <div className="flex h-40 items-center justify-center">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : detailData.length === 0 ? (
                                <div className="text-center py-8 text-muted-foreground">
                                    No products assigned.
                                </div>
                            ) : (
                                <div className="rounded-md border flex-1 overflow-auto bg-card">
                                    <Table>
                                        <TableHeader className="sticky top-0 bg-background z-10 shadow-sm">
                                            <TableRow>
                                                <TableHead>Product</TableHead>
                                                <TableHead className="text-right">Qty</TableHead>
                                                <TableHead className="text-right w-[100px]">Assigned</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {detailData.map((detail) => (
                                                <TableRow key={detail._id}>
                                                    <TableCell>
                                                        <div className="font-medium flex items-center gap-2">
                                                            <Package className="h-4 w-4 text-muted-foreground" />
                                                            {detail.productName || "Unknown Product"}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground pl-6">
                                                            {detail.sku}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right font-bold text-primary">
                                                        {detail.quantity}
                                                    </TableCell>
                                                    <TableCell className="text-right text-muted-foreground text-xs">
                                                        {detail.assignedDate
                                                            ? new Date(detail.assignedDate).toLocaleDateString()
                                                            : "-"}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </SheetContent>
        </Sheet>
    );
}
