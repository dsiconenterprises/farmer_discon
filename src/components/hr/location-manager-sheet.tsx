"use client";

import { useState, useEffect } from "react";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { Separator } from "@/components/ui/separator";

interface Location {
    _id: string;
    name: string;
    address?: string;
}

interface LocationManagerSheetProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onUpdate: () => void;
}

export function LocationManagerSheet({
    open,
    onOpenChange,
    onUpdate,
}: LocationManagerSheetProps) {
    const [locations, setLocations] = useState<Location[]>([]);
    const [loading, setLoading] = useState(false);
    const [newLocationName, setNewLocationName] = useState("");
    const [newLocationAddress, setNewLocationAddress] = useState("");
    const [adding, setAdding] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState("");
    const [editAddress, setEditAddress] = useState("");

    const fetchLocations = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/hr/employees/locations");
            if (res.ok) {
                const data = await res.json();
                setLocations(data.locations || []);
            }
        } catch (error) {
            console.error("Failed to fetch locations", error);
            toast.error("Failed to fetch locations");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            fetchLocations();
        }
    }, [open]);

    const handleAdd = async () => {
        if (!newLocationName.trim()) {
            toast.error("Location name is required");
            return;
        }
        setAdding(true);
        try {
            const res = await fetch("/api/hr/employees/locations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: newLocationName,
                    address: newLocationAddress,
                }),
            });

            if (res.ok) {
                toast.success("Location added successfully");
                setNewLocationName("");
                setNewLocationAddress("");
                fetchLocations();
                onUpdate();
            } else {
                toast.error("Failed to add location");
            }
        } catch (error) {
            console.error(error);
            toast.error("Error adding location");
        } finally {
            setAdding(false);
        }
    };

    const handleUpdate = async (id: string) => {
        try {
            const res = await fetch(`/api/hr/employees/locations/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: editName, address: editAddress }),
            });

            if (res.ok) {
                toast.success("Location updated successfully");
                setEditingId(null);
                fetchLocations();
                onUpdate();
            } else {
                toast.error("Failed to update location");
            }
        } catch (error) {
            console.error(error);
            toast.error("Error updating location");
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this location?")) return;
        try {
            const res = await fetch(`/api/hr/employees/locations/${id}`, {
                method: "DELETE",
            });

            if (res.ok) {
                toast.success("Location deleted successfully");
                fetchLocations();
                onUpdate();
            } else {
                toast.error("Failed to delete location");
            }
        } catch (error) {
            console.error(error);
            toast.error("Error deleting location");
        }
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="w-full sm:max-w-md flex flex-col p-0">
                <SheetHeader className="border-b px-4">
                    <SheetTitle>Manage Locations</SheetTitle>
                    <SheetDescription>
                        Add, edit, or remove office locations.
                    </SheetDescription>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto px-4 space-y-4">
                    <div className="space-y-2">
                        <div>
                            <Label htmlFor="new-loc-name" className="text-xs">
                                Name
                            </Label>
                            <Input
                                id="new-loc-name"
                                value={newLocationName}
                                onChange={(e) => setNewLocationName(e.target.value)}
                                placeholder="e.g. New York Office"
                            />
                        </div>
                        <div>
                            <Label htmlFor="new-loc-addr" className="text-xs">
                                Address (Optional)
                            </Label>
                            <Input
                                id="new-loc-addr"
                                value={newLocationAddress}
                                onChange={(e) => setNewLocationAddress(e.target.value)}
                                placeholder="123 Main St"
                            />
                        </div>
                        <Button
                            size="sm"
                            onClick={handleAdd}
                            disabled={adding}
                            className="w-full"
                        >
                            {adding && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                            Add Location
                        </Button>
                    </div>

                    <Separator />

                    <div className="space-y-2">
                        <h3 className="font-medium text-sm">Existing Locations</h3>
                        {loading ? (
                            <div className="flex justify-center p-4">
                                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            </div>
                        ) : locations.length === 0 ? (
                            <p className="text-sm text-muted-foreground text-center p-4">
                                No locations found.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {locations.map((loc) => (
                                    <div
                                        key={loc._id}
                                        className="flex items-center justify-between p-3 border rounded-md"
                                    >
                                        {editingId === loc._id ? (
                                            <div className="flex-1 space-y-2 mr-2">
                                                <Input
                                                    value={editName}
                                                    onChange={(e) => setEditName(e.target.value)}
                                                    placeholder="Name"
                                                    className="h-8 text-sm"
                                                />
                                                <Input
                                                    value={editAddress}
                                                    onChange={(e) => setEditAddress(e.target.value)}
                                                    placeholder="Address"
                                                    className="h-8 text-sm"
                                                />
                                                <div className="flex gap-2">
                                                    <Button
                                                        size="sm"
                                                        onClick={() => handleUpdate(loc._id)}
                                                        className="h-7 px-2 text-xs"
                                                    >
                                                        Save
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => setEditingId(null)}
                                                        className="h-7 px-2 text-xs"
                                                    >
                                                        Cancel
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div>
                                                    <p className="font-medium text-sm">{loc.name}</p>
                                                    {loc.address && (
                                                        <p className="text-xs text-muted-foreground">
                                                            {loc.address}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex gap-1">
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-8 w-8"
                                                        onClick={() => {
                                                            setEditingId(loc._id);
                                                            setEditName(loc.name);
                                                            setEditAddress(loc.address || "");
                                                        }}
                                                    >
                                                        <Pencil className="h-3 w-3" />
                                                    </Button>
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-8 w-8 text-destructive"
                                                        onClick={() => handleDelete(loc._id)}
                                                    >
                                                        <Trash2 className="h-3 w-3" />
                                                    </Button>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                <div className="border-t px-4 py-4">
                    <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)}>Close</Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}
