"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { LayoutWrapper } from "@/components/layout-wrapper";
import { DataTable } from "@/components/ui/data-table";
import { getColumns } from "./_components/columns";
import { FarmerForm } from "./_components/farmer-form";
import { FarmerFormValues } from "./_components/schema";
import { FarmerDetails } from "./_components/farmer-details";
import {
    Sheet,
    SheetContent,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Plus, Search, Download, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { format } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const STATES = ["Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Lakshadweep", "Delhi", "Puducherry", "Ladakh", "Jammu and Kashmir"];
const GENDERS = ["Male", "Female", "Other"];
const CASTES = ["General", "SC", "ST", "OBC", "Other"];

const RegistrationPage = () => {
    const [data, setData] = useState<FarmerFormValues[]>([]);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [editingFarmer, setEditingFarmer] = useState<FarmerFormValues | null>(
        null
    );
    const [isViewMode, setIsViewMode] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [deleteId, setDeleteId] = useState<string | null>(null);

    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
    const [filters, setFilters] = useState({
        state: "all",
        gender: "all",
        caste: "all",
        membershipFrom: "",
        membershipTo: ""
    });

    const searchParams = useSearchParams();
    const addNewTrigger = searchParams.get("addNew") === "true";
    const mobileFromUrl = searchParams.get("mobileNumber");

    useEffect(() => {
        if (addNewTrigger) {
            setEditingFarmer({ mobileNumber: mobileFromUrl || "" } as any);
            setIsViewMode(false);
            setIsSheetOpen(true);
        }
    }, [addNewTrigger, mobileFromUrl]);

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(searchTerm), 500);
        return () => clearTimeout(timer);
    }, [searchTerm]);
    const fetchFarmers = async () => {
        try {
            setIsLoading(true);
            const params = new URLSearchParams({
                page: page.toString(),
                limit: "10",
                search: debouncedSearch,
                state: filters.state === "all" ? "" : filters.state,
                gender: filters.gender === "all" ? "" : filters.gender,
                caste: filters.caste === "all" ? "" : filters.caste,
                membershipFrom: filters.membershipFrom,
                membershipTo: filters.membershipTo,
            });
            const response = await axios.get(`/api/farmer/registration?${params.toString()}`);
            const farmers = response.data.farmers.map((farmer: any) => ({
                ...farmer,
                dateOfBirth: farmer.dateOfBirth ? new Date(farmer.dateOfBirth) : undefined,
                dateOfMembership: farmer.dateOfMembership
                    ? new Date(farmer.dateOfMembership)
                    : undefined,
            }));
            setData(farmers);
            setTotalPages(response.data.pagination?.totalPages || 1);
        } catch (error) {
            console.error(error);
            toast.error("Failed to fetch farmers");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchFarmers();
    }, [debouncedSearch, page, filters]);

    const handleAdd = () => {
        setEditingFarmer(null);
        setIsViewMode(false);
        setIsSheetOpen(true);
    };

    const handleEdit = (farmer: FarmerFormValues) => {
        setEditingFarmer(farmer);
        setIsViewMode(false);
        setIsSheetOpen(true);
    };

    const handleView = (farmer: FarmerFormValues) => {
        setEditingFarmer(farmer);
        setIsViewMode(true);
        setIsSheetOpen(true);
    };

    const handleDelete = async (farmer: FarmerFormValues) => {
        setDeleteId(farmer.id || null);
    };

    const confirmDelete = async () => {
        if (!deleteId) return;
        try {
            await axios.delete(`/api/farmer/registration?id=${deleteId}`);
            toast.success("Farmer deleted successfully");
            fetchFarmers();
        } catch (error) {
            console.error(error);
            toast.error("Failed to delete farmer");
        } finally {
            setDeleteId(null);
        }
    };

    const columns = useMemo(
        () =>
            getColumns({
                onEdit: handleEdit,
                onDelete: handleDelete,
            }),
        []
    );

    const handleSubmit = async (values: FarmerFormValues) => {
        try {
            if (editingFarmer?.id) {
                // Update
                await axios.patch("/api/farmer/registration", {
                    ...values,
                    id: editingFarmer.id,
                });
                toast.success("Farmer updated successfully");
            } else {
                // Add
                await axios.post("/api/farmer/registration", values);
                toast.success("Farmer created successfully");
            }
            fetchFarmers();
            setIsSheetOpen(false);
        } catch (error: any) {
            console.error(error);
            const errorMessage = error.response?.data?.error || "Something went wrong";
            toast.error(errorMessage);
        }
    };

    const handleExport = async () => {
        try {
            setIsLoading(true);
            const params = new URLSearchParams({
                page: "1",
                limit: "100000",
                search: debouncedSearch,
                state: filters.state === "all" ? "" : filters.state,
                gender: filters.gender === "all" ? "" : filters.gender,
                caste: filters.caste === "all" ? "" : filters.caste,
                membershipFrom: filters.membershipFrom,
                membershipTo: filters.membershipTo,
            });
            const response = await axios.get(`/api/farmer/registration?${params.toString()}`);

            const allFarmers = response.data.farmers;
            if (!allFarmers || allFarmers.length === 0) {
                toast.error("No data to export");
                return;
            }

            let html = `
            <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
            <head>
            <meta charset="utf-8" />
            <style>
                .td-header { font-weight: bold; text-align: left; border: none; }
                .td-yellow { background-color: #FFFF00; font-weight: bold; border: 1px solid #000; text-align: center; vertical-align: middle; }
                .td-cell { border: 1px solid #000; text-align: center; }
            </style>
            </head>
            <body>
            <table>
                <tr><td colspan="5" class="td-header" style="color: #002060;">List of Shareholders</td></tr>
                <tr><td colspan="5" class="td-header" style="color: #002060;">FARMERS PRODUCER COMPANY LIMITED</td></tr>
                <tr><td colspan="5" class="td-header" style="color: #002060;">Address</td></tr>
                <tr><td colspan="5" class="td-header" style="color: #002060;">State: Uttar Pradesh</td></tr>
                <tr><td colspan="5" class="td-header" style="color: #002060;">District:</td></tr>
                <tr><td colspan="5" class="td-header" style="color: #002060;">BLOCK-</td></tr>
                <tr>
            `;

            const headers = [
                "Sr. No", "Name of Farmer", "Father Name", "Director/Pram No. if",
                "DIN No. if any", "Village", "Date of Birth", "Date of Member",
                "Caste", "Gender", "Identity Card Type", "Identity Card ID No.",
                "Mobile Number", "Land holding (In Ha)", "Khasra No.", "Receipt No.",
                "Share Money", "No. of Share issued", "Folio Number From", "Folio Number To",
                "Account Number", "IFSC Code", "Bank Name", "Account Holder Name"
            ];

            headers.forEach(h => {
                html += `<td class="td-yellow">${h}</td>`;
            });
            html += `</tr>`;

            allFarmers.forEach((f: any, index: number) => {
                const idType = f.aadharCard ? "Aadhaar" : (f.panCard ? "PAN" : "");
                const idNo = f.aadharCard || f.panCard || "";

                const row = [
                    index + 1,
                    f.name,
                    f.fatherName,
                    f.designation,
                    f.dinNo,
                    f.village,
                    f.dateOfBirth ? format(new Date(f.dateOfBirth), "dd-MMM-yyyy") : "",
                    f.dateOfMembership ? format(new Date(f.dateOfMembership), "dd-MMM-yyyy") : "",
                    f.caste,
                    f.gender,
                    idType,
                    idNo,
                    f.mobileNumber,
                    f.landHolding,
                    f.khasraNo,
                    "", // Receipt No
                    f.shareMoney,
                    f.numberOfShares,
                    f.folioNumber?.from,
                    f.folioNumber?.to,
                    f.bankDetails?.accountNumber,
                    f.bankDetails?.ifscCode,
                    f.bankDetails?.bankName,
                    f.bankDetails?.accountHolderName
                ];

                html += `<tr>`;
                row.forEach(cell => {
                    html += `<td class="td-cell">${cell === undefined || cell === null ? "" : cell}</td>`;
                });
                html += `</tr>`;
            });

            html += `</table></body></html>`;

            const blob = new Blob([html], { type: "application/vnd.ms-excel" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `farmers_export_${format(new Date(), "yyyy-MM-dd")}.xls`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);

            toast.success("Data exported successfully");
        } catch (error) {
            console.error("Export error:", error);
            toast.error("Failed to export data");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <LayoutWrapper title="Manage Registration">
            <div className="flex flex-col gap-4">
                <DataTable
                    columns={columns}
                    data={data}
                    onRowClick={handleView}
                    loading={isLoading}
                    customSearch={
                        <div className="relative w-full max-w-sm">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search farmers..."
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setPage(1);
                                }}
                                className="pl-8"
                            />
                        </div>
                    }
                    leftActions={
                        <div className="flex gap-2">
                            <Button onClick={handleAdd}>
                                <Plus className="mr-2 h-4 w-4" /> Add Farmer
                            </Button>
                            <Button variant="outline" onClick={handleExport} disabled={isLoading}>
                                <Download className="mr-2 h-4 w-4" /> Export Data
                            </Button>
                            <Button variant="outline" onClick={() => setIsFilterSheetOpen(true)} disabled={isLoading}>
                                <Filter className="mr-2 h-4 w-4" /> Filter
                            </Button>
                        </div>
                    }
                />
                <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">
                        Page {page} of {totalPages}
                    </p>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            disabled={page === 1}
                        >
                            Previous
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            disabled={page === totalPages}
                        >
                            Next
                        </Button>
                    </div>
                </div>

                <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                    <SheetContent
                        side="right"
                        className="w-full sm:max-w-xl flex flex-col"
                    >
                        <SheetHeader className="border-b">
                            <SheetTitle>
                                {isViewMode
                                    ? "Farmer Details"
                                    : editingFarmer
                                        ? "Edit Farmer"
                                        : "New Farmer Registration"}
                            </SheetTitle>
                        </SheetHeader>
                        <ScrollArea className="flex-1 overflow-y-auto">
                            {isViewMode && editingFarmer ? (
                                <FarmerDetails data={editingFarmer} />
                            ) : (
                                <FarmerForm
                                    defaultValues={editingFarmer || undefined}
                                    onSubmit={handleSubmit}
                                />
                            )}
                        </ScrollArea>
                        <SheetFooter className="border-t">
                            {!isViewMode && (
                                <Button type="submit" form="farmer-form">
                                    {editingFarmer ? "Update" : "Submit"}
                                </Button>
                            )}
                            <Button variant="outline" onClick={() => setIsSheetOpen(false)}>
                                Close
                            </Button>
                        </SheetFooter>
                    </SheetContent>
                </Sheet>

                <Sheet open={isFilterSheetOpen} onOpenChange={setIsFilterSheetOpen}>
                    <SheetContent side="right" className="w-full sm:max-w-md">
                        <SheetHeader className="border-b">
                            <SheetTitle>Filter Farmers</SheetTitle>
                        </SheetHeader>
                        <ScrollArea className="flex-1">
                            <div className="space-y-4 px-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">State</label>
                                    <Select value={filters.state} onValueChange={(v) => { setFilters({ ...filters, state: v }); setPage(1); }}>
                                        <SelectTrigger className="w-full"><SelectValue placeholder="Select State" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All States</SelectItem>
                                            {STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Gender</label>
                                    <Select value={filters.gender} onValueChange={(v) => { setFilters({ ...filters, gender: v }); setPage(1); }}>
                                        <SelectTrigger className="w-full"><SelectValue placeholder="Select Gender" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Genders</SelectItem>
                                            {GENDERS.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Caste</label>
                                    <Select value={filters.caste} onValueChange={(v) => { setFilters({ ...filters, caste: v }); setPage(1); }}>
                                        <SelectTrigger className="w-full"><SelectValue placeholder="Select Caste" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Castes</SelectItem>
                                            {CASTES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Date of Membership (From)</label>
                                        <Input
                                            type="date"
                                            value={filters.membershipFrom}
                                            onChange={(e) => { setFilters({ ...filters, membershipFrom: e.target.value }); setPage(1); }}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Date of Membership (To)</label>
                                        <Input
                                            type="date"
                                            value={filters.membershipTo}
                                            onChange={(e) => { setFilters({ ...filters, membershipTo: e.target.value }); setPage(1); }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </ScrollArea>
                        <SheetFooter className="border-t">
                            <Button className="w-full" onClick={() => setIsFilterSheetOpen(false)}>Apply Filters</Button>
                            <Button
                                variant="outline"
                                className="w-full"
                                onClick={() => {
                                    setFilters({
                                        state: "all",
                                        gender: "all",
                                        caste: "all",
                                        membershipFrom: "",
                                        membershipTo: ""
                                    });
                                    setPage(1);
                                }}
                            >
                                Clear Filters
                            </Button>
                        </SheetFooter>
                    </SheetContent>
                </Sheet>

                <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This action cannot be undone. This will permanently delete the farmer profile using ID {deleteId}.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">
                                Delete
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </LayoutWrapper>
    );
};

const RegistrationPageWrapper = () => (
    <Suspense fallback={<div>Loading...</div>}>
        <RegistrationPage />
    </Suspense>
);

export default RegistrationPageWrapper;
