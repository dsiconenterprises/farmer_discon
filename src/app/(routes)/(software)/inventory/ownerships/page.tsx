"use client";

import { useEffect, useState, useRef } from "react";
import { DataTable, BooleanBadge } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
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
import { OwnershipForm, OwnershipFormRef } from "@/components/inventory/ownership-form";
import { toast } from "sonner";
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Separator } from "@/components/ui/separator";
import { Info } from "lucide-react";

interface Ownership {
  _id: string;
  ownershipName: string;
  managedBy: string;
  isActive?: boolean;
}

export default function OwnershipsPage() {
  const [data, setData] = useState<Ownership[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingOwnership, setEditingOwnership] = useState<Ownership | null>(
    null
  );
  const [isSaving, setIsSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [ownershipToDelete, setOwnershipToDelete] = useState<Ownership | null>(null);
  const formRef = useRef<OwnershipFormRef>(null);

  const fetchOwnerships = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/inventory/ownerships?page=${page}&limit=10&search=${encodeURIComponent(
          search
        )}`
      );
      const result = await response.json();
      setData(result.data || []);
      setTotalPages(result.pagination?.totalPages || 1);
      setTotal(result.pagination?.total || 0);
    } catch (error) {
      toast.error("Failed to fetch ownerships");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOwnerships();
  }, [page, search]);

  const confirmDelete = async () => {
    if (!ownershipToDelete) return;

    try {
      const response = await fetch(`/api/inventory/ownerships/${ownershipToDelete._id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        toast.success("Ownership deleted successfully");
        fetchOwnerships();
      } else {
        toast.error("Failed to delete ownership");
      }
    } catch (error) {
      toast.error("Failed to delete ownership");
    } finally {
      setDeleteDialogOpen(false);
      setOwnershipToDelete(null);
    }
  };

  const columns: ColumnDef<Ownership>[] = [
    {
      accessorKey: "ownershipName",
      header: "Ownership Name",
    },
    {
      accessorKey: "managedBy",
      header: "Managed By",
    },
    {
      accessorKey: "isActive",
      header: "Active",
      cell: ({ row }) => <BooleanBadge value={!!row.original.isActive} />,
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setEditingOwnership(row.original);
              setOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setOwnershipToDelete(row.original);
              setDeleteDialogOpen(true);
            }}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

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
            <h1 className="text-base font-medium">Ownerships</h1>
            <div className="ml-auto flex items-center gap-2">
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
        <div className="space-y-4 p-4">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
              <SheetHeader className="border-b">
                <SheetTitle>
                  {editingOwnership ? "Edit Ownership" : "Add New Ownership"}
                </SheetTitle>
                <SheetDescription>
                  {editingOwnership
                    ? "Update ownership information"
                    : "Create a new ownership"}
                </SheetDescription>
              </SheetHeader>
              <div className="p-4">
                <OwnershipForm
                  ref={formRef}
                  ownership={editingOwnership}
                  onSuccess={() => {
                    setOpen(false);
                    setEditingOwnership(null);
                    fetchOwnerships();
                  }}
                  onLoadingChange={setIsSaving}
                />
              </div>
              <SheetFooter className="border-t">
                <div className="flex flex-col w-full gap-2">
                  <Button onClick={() => formRef.current?.submit()} disabled={isSaving}>
                    {isSaving ? "Saving..." : editingOwnership ? "Update" : "Create"}
                  </Button>
                  <Button variant="outline" onClick={() => setOpen(false)}>
                    Close
                  </Button>
                </div>
              </SheetFooter>
            </SheetContent>
          </Sheet>

          <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete the ownership
                  "{ownershipToDelete?.ownershipName}" and remove your data from our servers.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={confirmDelete}>
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <DataTable
            columns={columns}
            data={data}
            searchKey="ownershipName"
            searchPlaceholder="Search ownerships..."
            loading={loading}
            leftActions={
              <Button
                variant="default"
                onClick={() => {
                  setEditingOwnership(null);
                  setOpen(true);
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Ownership
              </Button>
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
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
