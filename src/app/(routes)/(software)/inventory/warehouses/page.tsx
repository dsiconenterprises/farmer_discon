"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Plus, Pencil } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { WarehouseForm, WarehouseFormRef } from "@/components/inventory/warehouse-form";
import { toast } from "sonner";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "@/components/app-sidebar";
import { Info } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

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


export default function WarehousesPage() {
  const router = useRouter();
  const [data, setData] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const formRef = useRef<WarehouseFormRef>(null);

  const fetchWarehouses = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/inventory/warehouses?page=${page}&limit=10&search=${encodeURIComponent(search)}`
      );
      const result = await response.json();
      setData(result.data || []);
      setTotalPages(result.pagination?.totalPages || 1);
      setTotal(result.pagination?.total || 0);
    } catch (error) {
      toast.error("Failed to fetch warehouses");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWarehouses();
  }, [page, search]);

  const handleRowClick = (warehouse: Warehouse) => {
    router.push(`/inventory/warehouses/${warehouse._id}`);
  };

  const columns: ColumnDef<Warehouse>[] = [
    {
      accessorKey: "name",
      header: "Name",
    },
    {
      accessorKey: "location.city",
      header: "City",
    },
    {
      accessorKey: "location.state",
      header: "State",
    },
    {
      accessorKey: "contact.phone",
      header: "Phone",
    },
    {
      accessorKey: "contact.email",
      header: "Email",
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
              setEditingWarehouse(row.original);
              setOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" />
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
            <h1 className="text-base font-medium">Warehouses</h1>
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
            <SheetContent className="w-full sm:max-w-lg">
              <SheetHeader className="border-b">
                <SheetTitle>
                  {editingWarehouse ? "Edit Warehouse" : "Add New Warehouse"}
                </SheetTitle>
                <SheetDescription>
                  {editingWarehouse
                    ? "Update warehouse information"
                    : "Create a new warehouse"}
                </SheetDescription>
              </SheetHeader>
              <ScrollArea className="px-4 overflow-y-auto">
                <WarehouseForm
                  ref={formRef}
                  warehouse={editingWarehouse}
                  onSuccess={() => {
                    setOpen(false);
                    setEditingWarehouse(null);
                    fetchWarehouses();
                  }}
                  onLoadingChange={setIsSaving}
                />
              </ScrollArea>
              <SheetFooter className="border-t">
                <Button onClick={() => formRef.current?.submit()} disabled={isSaving}>
                  {isSaving ? "Saving..." : editingWarehouse ? "Update" : "Create"}
                </Button>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Close
                </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>

          <DataTable
            columns={columns}
            data={data}
            searchKey="name"
            searchPlaceholder="Search warehouses..."
            loading={loading}
            onRowClick={handleRowClick}
            leftActions={
              <Button
                variant="default"
                onClick={() => {
                  setEditingWarehouse(null);
                  setOpen(true);
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Warehouse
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
