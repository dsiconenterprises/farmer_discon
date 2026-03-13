"use client";

import { useEffect, useState } from "react";
import * as React from "react";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import {
    Search, Filter, QrCode, Download, FileText,
    Pencil, MapPin, UserCheck, RotateCcw, History, X
} from "lucide-react";
import JsBarcode from "jsbarcode";
import { jsPDF } from "jspdf";
import { Input } from "@/components/ui/input";
import { getAllStates, getDistricts } from 'india-state-district';
import { Textarea } from "@/components/ui/textarea";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription
} from "@/components/ui/dialog";
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface HistoryEntry {
    action: string;
    timestamp: string;
    by?: string;
    assignedTo?: string;
    location?: string;
    notes?: string;
    condition?: string;
    fromWarehouseId?: string;
    toWarehouseId?: string;
    status?: string;
}

interface ProductSerial {
    _id: string;
    serialNumber: string;
    productId: string;
    warehouseId: string;
    supplierId?: string;
    assignedTo?: string;
    assignedDate?: string;
    status: string;
    condition: string;
    location?: string;
    notes?: string;
    history?: HistoryEntry[];
    createdAt: string;
    updatedAt: string;
}

interface Product { _id: string; itemName: string; sku: string; }
interface Warehouse { _id: string; name: string; }
interface Employee { _id: string; name: string; employeeId: string; }

// ─── Barcode widget ────────────────────────────────────────────────────────────
const BarcodeDisplay = ({ value }: { value: string }) => {
    const canvasRef = React.useRef<HTMLCanvasElement>(null);
    React.useEffect(() => {
        if (canvasRef.current && value) {
            JsBarcode(canvasRef.current, value, {
                format: "CODE128", displayValue: true,
                fontSize: 32, margin: 10, width: 3, height: 100,
                fontOptions: "bold", font: "monospace"
            });
        }
    }, [value]);
    return <canvas ref={canvasRef} style={{ width: "100%", maxWidth: "350px", height: "auto" }} />;
};

// ─── History pill ──────────────────────────────────────────────────────────────
const actionLabel: Record<string, { label: string; color: string }> = {
    created: { label: "Created", color: "bg-slate-500" },
    assigned: { label: "Assigned", color: "bg-blue-600" },
    returned: { label: "Returned", color: "bg-green-600" },
    transferred: { label: "Transferred", color: "bg-purple-600" },
    location_updated: { label: "Location Updated", color: "bg-amber-500" },
    updated: { label: "Updated", color: "bg-gray-500" },
    sold: { label: "Sold", color: "bg-slate-800" },
};

const HistoryTimeline = ({
    history,
    getWarehouseName,
    getEmployeeName,
}: {
    history: HistoryEntry[];
    getWarehouseName: (id: string) => string;
    getEmployeeName: (id?: string) => string;
}) => {
    if (!history || history.length === 0) {
        return <p className="text-sm text-muted-foreground py-4 text-center">No history recorded yet.</p>;
    }
    return (
        <div className="relative pl-5 space-y-4">
            <div className="absolute left-2 top-0 bottom-0 w-px bg-border" />
            {[...history].reverse().map((h, i) => {
                const meta = actionLabel[h.action] ?? { label: h.action, color: "bg-gray-400" };
                return (
                    <div key={i} className="relative">
                        <div className={`absolute -left-[14px] top-1.5 h-3 w-3 rounded-full border-2 border-background ${meta.color}`} />
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                                <Badge className={`text-xs text-white ${meta.color}`}>{meta.label}</Badge>
                                <span className="text-xs text-muted-foreground">
                                    {new Date(h.timestamp).toLocaleString()}
                                </span>
                            </div>
                            <div className="text-xs space-y-0.5 mt-1">
                                {h.assignedTo && (
                                    <p><span className="font-medium">Employee:</span> {getEmployeeName(h.assignedTo)}</p>
                                )}
                                {h.location && (
                                    <p><span className="font-medium">Location:</span> {h.location}</p>
                                )}
                                {h.fromWarehouseId && h.toWarehouseId && (
                                    <p>
                                        <span className="font-medium">From:</span> {getWarehouseName(h.fromWarehouseId)}
                                        {" → "}
                                        <span className="font-medium">To:</span> {getWarehouseName(h.toWarehouseId)}
                                    </p>
                                )}
                                {h.condition && (
                                    <p><span className="font-medium">Condition:</span> {h.condition}</p>
                                )}
                                {h.notes && (
                                    <p className="italic text-muted-foreground">"{h.notes}"</p>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

// ─── Main Component ────────────────────────────────────────────────────────────
const ProductSerialsPage = () => {
    const [data, setData] = useState<ProductSerial[]>([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [search, setSearch] = useState("");
    const [searchInput, setSearchInput] = useState("");

    // Filter options
    const [products, setProducts] = useState<Product[]>([]);
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [employees, setEmployees] = useState<Employee[]>([]);

    const [selectedProduct, setSelectedProduct] = useState("all");
    const [selectedWarehouse, setSelectedWarehouse] = useState("all");
    const [selectedEmployee, setSelectedEmployee] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");
    const [filterSheetOpen, setFilterSheetOpen] = useState(false);

    // Barcode dialog
    const [selectedSerialForBarcode, setSelectedSerialForBarcode] = useState<ProductSerial | null>(null);

    // Update sheet
    const [updateSerial, setUpdateSerial] = useState<ProductSerial | null>(null);
    const [updateTab, setUpdateTab] = useState("info");
    const [isSaving, setIsSaving] = useState(false);

    // Update form fields
    const [uAction, setUAction] = useState<"location" | "assign" | "return" | "update">("location");
    const [uAssignedTo, setUAssignedTo] = useState("");
    const [uLocation, setULocation] = useState("");
    const [selectedState, setSelectedState] = useState("");
    const [selectedDistrict, setSelectedDistrict] = useState("");
    const [uNotes, setUNotes] = useState("");
    const [uCondition, setUCondition] = useState("");
    const [uStatus, setUStatus] = useState("");

    // Fetch filter options
    useEffect(() => {
        const init = async () => {
            try {
                const [pRes, wRes, eRes] = await Promise.all([
                    fetch("/api/inventory/products?limit=1000"),
                    fetch("/api/inventory/warehouses?limit=1000"),
                    fetch("/api/hr/employees?limit=1000"),
                ]);
                const [p, w, e] = await Promise.all([pRes.json(), wRes.json(), eRes.json()]);
                setProducts(p.data || []);
                setWarehouses(w.data || []);
                setEmployees(e.employees || []);
            } catch (err) {
                console.error("Failed to fetch filter options:", err);
            }
        };
        init();
    }, []);

    const fetchSerials = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set("page", String(page));
            params.set("limit", "10");
            if (search) params.set("search", search);
            if (selectedProduct !== "all") params.set("productId", selectedProduct);
            if (selectedWarehouse !== "all") params.set("warehouseId", selectedWarehouse);
            if (selectedEmployee !== "all") params.set("assignedTo", selectedEmployee);
            if (selectedStatus !== "all") params.set("status", selectedStatus);

            const res = await fetch(`/api/inventory/product-serials?${params.toString()}`);
            const result = await res.json();
            setData(result.data || []);
            setTotalPages(result.pagination?.totalPages || 1);
            setTotal(result.pagination?.total || 0);
        } catch {
            toast.error("Failed to fetch product serials");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchSerials(); }, [page, search, selectedProduct, selectedWarehouse, selectedEmployee, selectedStatus]);

    // ── Update serial handler ──────────────────────────────────────────────────
    const openUpdateSheet = (serial: ProductSerial) => {
        setUpdateSerial(serial);
        setUpdateTab("info");
        setUAction("location");
        setULocation(serial.location || "");

        // Parse existing location back to state/district if format matches "District, State"
        let startStateCode = "";
        let startDistrict = "";
        if (serial.location && serial.location.includes(",")) {
            const parts = serial.location.split(",");
            if (parts.length === 2) {
                startDistrict = parts[0].trim();
                const startStateName = parts[1].trim();
                const matchedState = getAllStates().find((s: any) => s.name === startStateName);
                if (matchedState) startStateCode = matchedState.code;
            }
        }
        setSelectedState(startStateCode);
        setSelectedDistrict(startDistrict);

        setUNotes(serial.notes || "");
        setUCondition(serial.condition || "");
        setUStatus(serial.status || "");
        setUAssignedTo(serial.assignedTo || "");
    };

    const handleSaveUpdate = async () => {
        if (!updateSerial) return;
        setIsSaving(true);

        try {
            let body: any = {
                serialIds: [updateSerial._id],
                action: uAction,
            };

            if (uAction === "assign") {
                if (!uAssignedTo) { toast.error("Please select an employee"); setIsSaving(false); return; }
                body.assignedTo = uAssignedTo;
                body.location = uLocation;
                body.notes = uNotes;
            } else if (uAction === "return") {
                body.notes = uNotes;
                body.condition = uCondition;
            } else if (uAction === "location") {
                body.location = uLocation;
                body.notes = uNotes;
            } else if (uAction === "update") {
                body.status = uStatus;
                body.condition = uCondition;
                body.location = uLocation;
                body.notes = uNotes;
            }

            const res = await fetch("/api/inventory/product-serials", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });

            const result = await res.json();
            if (res.ok) {
                toast.success("Serial updated successfully");
                setUpdateSerial(null);
                fetchSerials();
            } else {
                toast.error(result.error || "Failed to update serial");
            }
        } catch {
            toast.error("Network error");
        } finally {
            setIsSaving(false);
        }
    };

    // ── Lookup helpers ─────────────────────────────────────────────────────────
    const getStateName = (code: string) => {
        const stateObj = getAllStates().find((s: any) => s.code === code);
        return stateObj ? stateObj.name : code;
    };

    const getProductName = (id: string) => {
        const p = products.find(x => x._id === id);
        return p ? `${p.itemName} (${p.sku})` : "Unknown Product";
    };
    const getWarehouseName = (id?: string) => {
        if (!id) return "—";
        const w = warehouses.find(x => x._id === id?.toString());
        return w ? w.name : "Unknown Warehouse";
    };
    const getEmployeeName = (id?: string) => {
        if (!id) return "—";
        const e = employees.find(x => x._id === id?.toString());
        return e ? `${e.name} (${e.employeeId})` : "Unknown Employee";
    };

    const getStatusBadge = (status: string) => {
        const map: Record<string, string> = {
            "In Stock": "bg-green-600",
            "Assigned": "bg-blue-600",
            "Maintenance": "bg-amber-600",
            "Retired": "bg-red-700",
            "Transferred": "bg-purple-600",
            "Sold": "bg-slate-800",
        };
        return <Badge className={`text-white ${map[status] ?? "bg-gray-500"}`}>{status}</Badge>;
    };

    // ── CSV / PDF exports ──────────────────────────────────────────────────────
    const handleDownloadFilteredSerials = async () => {
        try {
            const params = new URLSearchParams();
            params.set("limit", "10000");
            if (search) params.set("search", search);
            if (selectedProduct !== "all") params.set("productId", selectedProduct);
            if (selectedWarehouse !== "all") params.set("warehouseId", selectedWarehouse);
            if (selectedEmployee !== "all") params.set("assignedTo", selectedEmployee);
            if (selectedStatus !== "all") params.set("status", selectedStatus);

            const id = toast.loading("Preparing download...");
            const res = await fetch(`/api/inventory/product-serials?${params.toString()}`);
            const result = await res.json();
            const list = result.data || [];

            if (!list.length) { toast.dismiss(id); toast.error("No serials found"); return; }

            const rows = [["Serial Number", "Product", "Warehouse", "Assigned To", "Status", "Condition", "Location", "Notes"]];
            for (const s of list) {
                rows.push([
                    s.serialNumber,
                    getProductName(s.productId).replace(/,/g, " "),
                    getWarehouseName(s.warehouseId).replace(/,/g, " "),
                    getEmployeeName(s.assignedTo).replace(/,/g, " "),
                    s.status, s.condition,
                    (s.location || "").replace(/,/g, " "),
                    (s.notes || "").replace(/,/g, " "),
                ]);
            }

            const blob = new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url; a.download = `Product_Serials_${new Date().toISOString().split("T")[0]}.csv`;
            document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
            toast.dismiss(id); toast.success("Downloaded!");
        } catch { toast.error("Failed to export serials"); }
    };

    const handleDownloadBarcodesPDF = async () => {
        try {
            const params = new URLSearchParams();
            params.set("limit", "10000");
            if (search) params.set("search", search);
            if (selectedProduct !== "all") params.set("productId", selectedProduct);
            if (selectedWarehouse !== "all") params.set("warehouseId", selectedWarehouse);
            if (selectedEmployee !== "all") params.set("assignedTo", selectedEmployee);
            if (selectedStatus !== "all") params.set("status", selectedStatus);

            const id = toast.loading("Generating Barcodes PDF...");
            const res = await fetch(`/api/inventory/product-serials?${params.toString()}`);
            const result = await res.json();
            const list = result.data || [];

            if (!list.length) { toast.dismiss(id); toast.error("No serials found"); return; }

            const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
            const margin = 10, cols = 4;
            const barcodeWidth = (210 - margin * 2) / cols;
            const barcodeHeight = 25, marginY = 32;
            let x = margin, y = margin + 10;

            doc.setFontSize(16);
            doc.text(`Product Barcodes – ${new Date().toLocaleDateString()}`, margin, margin);

            for (let i = 0; i < list.length; i++) {
                const canvas = document.createElement("canvas");
                JsBarcode(canvas, list[i].serialNumber, {
                    format: "CODE128", displayValue: true,
                    fontSize: 40, margin: 20, width: 4, height: 120,
                    fontOptions: "bold", font: "monospace", textMargin: 10,
                });
                if (y + barcodeHeight > 297 - margin) { doc.addPage(); x = margin; y = margin; }
                const ratio = canvas.width / canvas.height;
                let rw = barcodeWidth - 5, rh = rw / ratio;
                if (rh > barcodeHeight) { rh = barcodeHeight; rw = rh * ratio; }
                doc.addImage(canvas.toDataURL("image/png", 1), "PNG",
                    x + (barcodeWidth - 5 - rw) / 2, y + (barcodeHeight - rh) / 2, rw, rh);
                x += barcodeWidth;
                if (x + barcodeWidth > 210) { x = margin; y += marginY; }
            }

            doc.save(`Product_Barcodes_${new Date().toISOString().split("T")[0]}.pdf`);
            toast.dismiss(id); toast.success("PDF generated!");
        } catch { toast.dismiss(); toast.error("Failed to generate PDF"); }
    };

    const handleDownloadBarcode = () => {
        if (!selectedSerialForBarcode) return;
        const canvas = document.createElement("canvas");
        JsBarcode(canvas, selectedSerialForBarcode.serialNumber, {
            format: "CODE128", displayValue: true,
            fontSize: 48, margin: 24, width: 6, height: 150,
            fontOptions: "bold", font: "monospace", textMargin: 12,
        });
        const a = document.createElement("a");
        a.download = `barcode-${selectedSerialForBarcode.serialNumber}.png`;
        a.href = canvas.toDataURL("image/png", 1);
        a.click();
    };

    const handleSearch = () => { setSearch(searchInput); setPage(1); };
    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") handleSearch(); };
    const handleClearFilters = () => { setSelectedProduct("all"); setSelectedWarehouse("all"); setSelectedEmployee("all"); setSelectedStatus("all"); setPage(1); };

    // ── Table columns ──────────────────────────────────────────────────────────
    const columns: ColumnDef<ProductSerial>[] = [
        {
            accessorKey: "serialNumber",
            header: "Serial No.",
            cell: ({ row }) => <span className="font-mono text-sm font-semibold">{row.original.serialNumber}</span>,
        },
        {
            id: "product",
            header: "Product (SKU)",
            cell: ({ row }) => <span className="text-sm">{getProductName(row.original.productId)}</span>,
        },
        {
            id: "warehouse",
            header: "Warehouse",
            cell: ({ row }) => <span className="text-sm">{getWarehouseName(row.original.warehouseId)}</span>,
        },
        {
            id: "location",
            header: "Location Tag",
            cell: ({ row }) => row.original.location
                ? <span className="text-xs flex items-center gap-1"><MapPin className="h-3 w-3 text-amber-500" />{row.original.location}</span>
                : <span className="text-muted-foreground text-xs">—</span>,
        },
        {
            id: "assignedTo",
            header: "Assigned To",
            cell: ({ row }) => <span className="text-sm">{getEmployeeName(row.original.assignedTo)}</span>,
        },
        {
            accessorKey: "status",
            header: "Status",
            cell: ({ row }) => getStatusBadge(row.original.status),
        },
        {
            accessorKey: "condition",
            header: "Condition",
            cell: ({ row }) => <span className="text-sm">{row.original.condition}</span>,
        },
        {
            id: "date",
            header: "Last Updated",
            cell: ({ row }) => <span className="text-xs text-muted-foreground">{new Date(row.original.updatedAt).toLocaleDateString()}</span>,
        },
        {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" className="h-7 w-7" title="Update Serial"
                        onClick={() => openUpdateSheet(row.original)}>
                        <Pencil className="h-4 w-4 text-primary" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 w-7" title="View Barcode"
                        onClick={() => setSelectedSerialForBarcode(row.original)}>
                        <QrCode className="h-4 w-4 text-primary" />
                    </Button>
                </div>
            ),
        },
    ];

    // ── Render ─────────────────────────────────────────────────────────────────
    return (
        <div className="space-y-3 w-full h-full">

            {/* ── Filter Sheet ─────────────────────────────────────────────── */}
            <Sheet open={filterSheetOpen} onOpenChange={setFilterSheetOpen}>
                <SheetContent className="w-full sm:max-w-md overflow-y-auto flex flex-col">
                    <SheetHeader className="border-b">
                        <SheetTitle>Filter Serials</SheetTitle>
                        <SheetDescription>Filter by product, warehouse, employee, or status.</SheetDescription>
                    </SheetHeader>
                    <div className="flex-1 overflow-y-auto px-4 pt-4 space-y-3">
                        {[
                            { label: "Product", value: selectedProduct, set: setSelectedProduct, options: products.map(p => ({ value: p._id, label: `${p.itemName} (${p.sku})` })), allLabel: "All Products" },
                            { label: "Warehouse", value: selectedWarehouse, set: setSelectedWarehouse, options: warehouses.map(w => ({ value: w._id, label: w.name })), allLabel: "All Warehouses" },
                            { label: "Assigned Employee", value: selectedEmployee, set: setSelectedEmployee, options: employees.map(e => ({ value: e._id, label: `${e.name} (${e.employeeId})` })), allLabel: "All Employees" },
                        ].map(({ label, value, set, options, allLabel }) => (
                            <div key={label} className="space-y-1">
                                <Label className="text-sm">{label}</Label>
                                <Select value={value} onValueChange={set}>
                                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">{allLabel}</SelectItem>
                                        {options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        ))}
                        <div className="space-y-1">
                            <Label className="text-sm">Status</Label>
                            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Statuses</SelectItem>
                                    <SelectItem value="In Stock">In Stock</SelectItem>
                                    <SelectItem value="Assigned">Assigned</SelectItem>
                                    <SelectItem value="Maintenance">Maintenance</SelectItem>
                                    <SelectItem value="Retired">Retired</SelectItem>
                                    <SelectItem value="Sold">Sold</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <SheetFooter className="border-t pt-4 mt-4 shrink-0">
                        <Button variant="outline" onClick={handleClearFilters}>Clear Filters</Button>
                        <SheetClose asChild><Button>Close</Button></SheetClose>
                    </SheetFooter>
                </SheetContent>
            </Sheet>

            {/* ── Update Serial Sheet ──────────────────────────────────────── */}
            <Sheet open={!!updateSerial} onOpenChange={(o) => !o && setUpdateSerial(null)}>
                <SheetContent className="w-full sm:max-w-lg overflow-y-auto flex flex-col">
                    <SheetHeader className="border-b">
                        <SheetTitle className="font-mono">{updateSerial?.serialNumber}</SheetTitle>
                        <SheetDescription>
                            {updateSerial && getProductName(updateSerial.productId)} · {updateSerial && getWarehouseName(updateSerial.warehouseId)}
                        </SheetDescription>
                    </SheetHeader>

                    <div className="flex-1 overflow-y-auto px-4 mt-3">
                        <Tabs value={updateTab} onValueChange={setUpdateTab}>
                            <TabsList className="w-full grid grid-cols-2">
                                <TabsTrigger value="info">Update</TabsTrigger>
                                <TabsTrigger value="history"><History className="h-3 w-3 mr-1" />Journey</TabsTrigger>
                            </TabsList>

                            {/* Info / Update tab */}
                            <TabsContent value="info" className="space-y-4 mt-4">

                                {/* Current snapshot */}
                                <div className="rounded-lg border p-3 space-y-1.5 bg-muted/30 text-sm">
                                    <div className="flex justify-between"><span className="text-muted-foreground">Status</span>{updateSerial && getStatusBadge(updateSerial.status)}</div>
                                    <div className="flex justify-between"><span className="text-muted-foreground">Condition</span><span>{updateSerial?.condition || "—"}</span></div>
                                    <div className="flex justify-between"><span className="text-muted-foreground">Assigned To</span><span>{getEmployeeName(updateSerial?.assignedTo)}</span></div>
                                    <div className="flex justify-between"><span className="text-muted-foreground">Location Tag</span><span>{updateSerial?.location || "—"}</span></div>
                                    {updateSerial?.notes && <div className="flex justify-between"><span className="text-muted-foreground">Notes</span><span className="max-w-[200px] text-right">{updateSerial.notes}</span></div>}
                                </div>

                                <Separator />

                                {/* Action selector */}
                                <div className="space-y-1">
                                    <Label>Action</Label>
                                    <Select value={uAction} onValueChange={(v) => setUAction(v as any)}>
                                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="location"><MapPin className="h-3 w-3 inline mr-1" />Update Location / Notes</SelectItem>
                                            {updateSerial?.status === "In Stock" && (
                                                <SelectItem value="assign"><UserCheck className="h-3 w-3 inline mr-1" />Assign to Employee</SelectItem>
                                            )}
                                            {updateSerial?.status === "Assigned" && (
                                                <SelectItem value="return"><RotateCcw className="h-3 w-3 inline mr-1" />Return to Stock</SelectItem>
                                            )}
                                            <SelectItem value="update">Edit Status / Condition</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Assign fields */}
                                {uAction === "assign" && (
                                    <div className="space-y-3">
                                        <div className="space-y-1">
                                            <Label>Employee *</Label>
                                            <Select value={uAssignedTo} onValueChange={setUAssignedTo}>
                                                <SelectTrigger className="w-full"><SelectValue placeholder="Select employee" /></SelectTrigger>
                                                <SelectContent>
                                                    {employees.map(e => <SelectItem key={e._id} value={e._id}>{e.name} ({e.employeeId})</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1">
                                            <Label>Location State <span className="text-muted-foreground text-xs">(optional)</span></Label>
                                            <Select value={selectedState} onValueChange={(stateCode) => {
                                                setSelectedState(stateCode);
                                                setSelectedDistrict("");
                                                const sName = getStateName(stateCode);
                                                if (stateCode) setULocation(selectedDistrict ? `${selectedDistrict}, ${sName}` : sName);
                                            }}>
                                                <SelectTrigger className="w-full"><SelectValue placeholder="Select State" /></SelectTrigger>
                                                <SelectContent>
                                                    {getAllStates().map((s: any) => <SelectItem key={s.code} value={s.code}>{s.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        {selectedState && (
                                            <div className="space-y-1">
                                                <Label>Location District <span className="text-muted-foreground text-xs">(optional)</span></Label>
                                                <Select value={selectedDistrict} onValueChange={(district) => {
                                                    setSelectedDistrict(district);
                                                    setULocation(`${district}, ${getStateName(selectedState)}`);
                                                }}>
                                                    <SelectTrigger className="w-full"><SelectValue placeholder="Select District" /></SelectTrigger>
                                                    <SelectContent>
                                                        {(getDistricts(selectedState) || []).map((d: any) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                        <div className="space-y-1">
                                            <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
                                            <Textarea value={uNotes} onChange={e => setUNotes(e.target.value)} placeholder="Any notes about this assignment..." rows={2} />
                                        </div>
                                    </div>
                                )}

                                {/* Return fields */}
                                {uAction === "return" && (
                                    <div className="space-y-3">
                                        <div className="space-y-1">
                                            <Label>Condition on Return</Label>
                                            <Select value={uCondition} onValueChange={setUCondition}>
                                                <SelectTrigger className="w-full"><SelectValue placeholder="Select condition" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="New">New</SelectItem>
                                                    <SelectItem value="Good">Good</SelectItem>
                                                    <SelectItem value="Fair">Fair</SelectItem>
                                                    <SelectItem value="Damaged">Damaged</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1">
                                            <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
                                            <Textarea value={uNotes} onChange={e => setUNotes(e.target.value)} placeholder="Reason for return, damage notes, etc." rows={2} />
                                        </div>
                                    </div>
                                )}

                                {/* Location fields */}
                                {uAction === "location" && (
                                    <div className="space-y-3">
                                        <div className="space-y-1">
                                            <Label>Location State</Label>
                                            <Select value={selectedState} onValueChange={(stateCode) => {
                                                setSelectedState(stateCode);
                                                setSelectedDistrict("");
                                                const sName = getStateName(stateCode);
                                                if (stateCode) setULocation(selectedDistrict ? `${selectedDistrict}, ${sName}` : sName);
                                            }}>
                                                <SelectTrigger className="w-full"><SelectValue placeholder="Select State" /></SelectTrigger>
                                                <SelectContent>
                                                    {getAllStates().map((s: any) => <SelectItem key={s.code} value={s.code}>{s.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        {selectedState && (
                                            <div className="space-y-1">
                                                <Label>Location District</Label>
                                                <Select value={selectedDistrict} onValueChange={(district) => {
                                                    setSelectedDistrict(district);
                                                    setULocation(`${district}, ${getStateName(selectedState)}`);
                                                }}>
                                                    <SelectTrigger className="w-full"><SelectValue placeholder="Select District" /></SelectTrigger>
                                                    <SelectContent>
                                                        {(getDistricts(selectedState) || []).map((d: any) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                        <div className="space-y-1">
                                            <Label>Notes</Label>
                                            <Textarea value={uNotes} onChange={e => setUNotes(e.target.value)} placeholder="Any additional notes..." rows={2} />
                                        </div>
                                    </div>
                                )}

                                {/* Generic update fields */}
                                {uAction === "update" && (
                                    <div className="space-y-3">
                                        <div className="space-y-1">
                                            <Label>Status</Label>
                                            <Select value={uStatus} onValueChange={setUStatus}>
                                                <SelectTrigger className="w-full"><SelectValue placeholder="Select status" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="In Stock">In Stock</SelectItem>
                                                    <SelectItem value="Assigned">Assigned</SelectItem>
                                                    <SelectItem value="Maintenance">Maintenance</SelectItem>
                                                    <SelectItem value="Retired">Retired</SelectItem>
                                                    <SelectItem value="Sold">Sold</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1">
                                            <Label>Condition</Label>
                                            <Select value={uCondition} onValueChange={setUCondition}>
                                                <SelectTrigger className="w-full"><SelectValue placeholder="Select condition" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="New">New</SelectItem>
                                                    <SelectItem value="Good">Good</SelectItem>
                                                    <SelectItem value="Fair">Fair</SelectItem>
                                                    <SelectItem value="Damaged">Damaged</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1">
                                            <Label>Location State</Label>
                                            <Select value={selectedState} onValueChange={(stateCode: any) => {
                                                setSelectedState(stateCode);
                                                setSelectedDistrict("");
                                                const sName = getStateName(stateCode);
                                                if (stateCode) setULocation(selectedDistrict ? `${selectedDistrict}, ${sName}` : sName);
                                            }}>
                                                <SelectTrigger className="w-full"><SelectValue placeholder="Select State" /></SelectTrigger>
                                                <SelectContent>
                                                    {getAllStates().map((s: any) => <SelectItem key={s.code} value={s.code}>{s.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        {selectedState && (
                                            <div className="space-y-1">
                                                <Label>Location District</Label>
                                                <Select value={selectedDistrict} onValueChange={(district: any) => {
                                                    setSelectedDistrict(district);
                                                    setULocation(`${district}, ${getStateName(selectedState)}`);
                                                }}>
                                                    <SelectTrigger className="w-full"><SelectValue placeholder="Select District" /></SelectTrigger>
                                                    <SelectContent>
                                                        {(getDistricts(selectedState) || []).map((d: any) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                        <div className="space-y-1">
                                            <Label>Notes</Label>
                                            <Textarea value={uNotes} onChange={e => setUNotes(e.target.value)} rows={2} />
                                        </div>
                                    </div>
                                )}
                            </TabsContent>

                            {/* History / Journey tab */}
                            <TabsContent value="history" className="mt-4">
                                <HistoryTimeline
                                    history={updateSerial?.history || []}
                                    getWarehouseName={getWarehouseName}
                                    getEmployeeName={getEmployeeName}
                                />
                            </TabsContent>
                        </Tabs>
                    </div>

                    <SheetFooter className="border-t pt-3 shrink-0">
                        <Button variant="outline" onClick={() => setUpdateSerial(null)} disabled={isSaving}>Cancel</Button>
                        {updateTab === "info" && (
                            <Button onClick={handleSaveUpdate} disabled={isSaving}>
                                {isSaving ? "Saving..." : "Save Update"}
                            </Button>
                        )}
                    </SheetFooter>
                </SheetContent>
            </Sheet>

            {/* ── Table ───────────────────────────────────────────────────── */}
            <DataTable
                columns={columns}
                data={data}
                loading={loading}
                customSearch={
                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search serial number..."
                                value={searchInput}
                                onChange={e => setSearchInput(e.target.value)}
                                onKeyDown={handleSearchKeyDown}
                                className="pl-8 min-w-[250px]"
                            />
                        </div>
                        <Button size="sm" onClick={handleSearch}>Search</Button>
                        {search && (
                            <Button size="sm" variant="outline" onClick={() => { setSearchInput(""); setSearch(""); setPage(1); }}>
                                <X className="h-3 w-3 mr-1" />Clear
                            </Button>
                        )}
                    </div>
                }
                leftActions={
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setFilterSheetOpen(true)}>
                            <Filter className="mr-2 h-4 w-4" />Filter Serials
                        </Button>
                        <Button variant="default" onClick={handleDownloadFilteredSerials}>
                            <FileText className="mr-2 h-4 w-4" />Export CSV
                        </Button>
                        <Button variant="secondary" onClick={handleDownloadBarcodesPDF}>
                            <Download className="mr-2 h-4 w-4" />Barcodes PDF
                        </Button>
                    </div>
                }
            />

            <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">Page {page} of {totalPages} ({total} serials)</p>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
                    <Button variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next</Button>
                </div>
            </div>

            {/* Barcode Dialog */}
            <Dialog open={!!selectedSerialForBarcode} onOpenChange={o => !o && setSelectedSerialForBarcode(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Barcode</DialogTitle>
                        <DialogDescription>
                            Serial: <span className="font-mono font-bold">{selectedSerialForBarcode?.serialNumber}</span>
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col items-center gap-6 pt-4">
                        <div className="flex justify-center bg-white p-4 rounded-xl border-2 border-dashed shadow-sm w-full">
                            {selectedSerialForBarcode && <BarcodeDisplay value={selectedSerialForBarcode.serialNumber} />}
                        </div>
                        <Button onClick={handleDownloadBarcode} className="w-full h-12" size="lg">
                            <Download className="mr-2 h-5 w-5" />Download Barcode (PNG)
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default ProductSerialsPage;
