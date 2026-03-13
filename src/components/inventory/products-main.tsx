"use client";

import { useEffect, useState } from "react";
import * as React from "react";
import {
  DataTable,
  BooleanBadge,
} from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Search, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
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
import {
  ProductForm,
  ProductFormRef,
} from "@/components/inventory/product-form";
import { toast } from "sonner";

interface Product {
  _id: string;
  itemName: string;
  sku: string;
  description?: string;
  price: number;
  gstRate: number; // percentage
  current_ownership?: string;
  isActive: boolean;
  featured: boolean;
  hsnCode?: string;
  stock?: Array<{
    warehouseId: string;
    quantity: number;
    status: string;
  }>;
}

interface Category {
  _id: string;
  name: string;
}

interface Supplier {
  _id: string;
  name: string;
  supplierCode?: string;
}

interface Ownership {
  _id: string;
  ownershipName: string;
}

const ProductsPage = () => {
  const [data, setData] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [open, setOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const formRef = React.useRef<ProductFormRef>(null);
  const [formLoading, setFormLoading] = useState(false);

  // Filter states
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [ownerships, setOwnerships] = useState<Ownership[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedOwnership, setSelectedOwnership] = useState<string>("all");
  const [selectedSupplier, setSelectedSupplier] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("none");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  // Fetch filter options
  useEffect(() => {
    const fetchFilterOptions = async () => {
      try {
        const [categoriesRes, suppliersRes, ownershipsRes] = await Promise.all([
          fetch("/api/inventory/categories?limit=1000"),
          fetch("/api/inventory/suppliers?limit=1000"),
          fetch("/api/inventory/ownerships?limit=1000"),
        ]);

        const categoriesData = await categoriesRes.json();
        const suppliersData = await suppliersRes.json();
        const ownershipsData = await ownershipsRes.json();

        setCategories(categoriesData.data || []);
        setSuppliers(suppliersData.data || []);
        setOwnerships(ownershipsData.data || []);
      } catch (error) {
        console.error("Failed to fetch filter options:", error);
      }
    };

    fetchFilterOptions();
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "10");
      if (search) params.set("search", search);
      if (selectedCategory !== "all")
        params.set("categoryId", selectedCategory);
      if (selectedOwnership !== "all")
        params.set("ownershipId", selectedOwnership);
      if (selectedSupplier !== "all")
        params.set("supplierId", selectedSupplier);
      if (sortBy !== "none") params.set("sortBy", sortBy);

      const response = await fetch(
        `/api/inventory/products?${params.toString()}`
      );
      const result = await response.json();

      setData(result.data || []);
      setTotalPages(result.pagination?.totalPages || 1);
      setTotal(result.pagination?.total || 0);
    } catch (error) {
      toast.error("Failed to fetch products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [
    page,
    search,
    selectedCategory,
    selectedOwnership,
    selectedSupplier,
    sortBy,
  ]);

  const handleSearch = () => {
    setSearch(searchInput);
    setPage(1); // Reset to first page when searching
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setOpen(true);
  };

  const handleFormSuccess = () => {
    setOpen(false);
    setEditingProduct(null);
    fetchProducts();
  };

  const handleAddProduct = () => {
    setEditingProduct(null);
    setOpen(true);
  };

  const columns: ColumnDef<Product>[] = [
    {
      accessorKey: "itemName",
      header: "Item Name",
    },
    {
      accessorKey: "sku",
      header: "SKU",
    },
    {
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => {
        const desc = row.original.description;
        return (
          <div className="max-w-[300px]">
            {desc ? (
              <p className="text-sm text-muted-foreground line-clamp-2">
                {desc}
              </p>
            ) : (
              <span className="text-sm text-muted-foreground">-</span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "price",
      header: "Price",
      cell: ({ row }) => `₹${row.original.price?.toFixed(2) || 0}`,
    },
    {
      id: "priceInclGst",
      header: "Price (incl. GST)",
      cell: ({ row }) => {
        const price = Number(row.original.price ?? 0);
        const rate = Number(row.original.gstRate ?? 0);
        const withGst = price * (1 + rate / 100);
        return `₹${withGst.toFixed(2)}`;
      },
    },
    {
      accessorKey: "isActive",
      header: "Active",
      cell: ({ row }) => <BooleanBadge value={row.original.isActive} />,
    },
    {
      accessorKey: "featured",
      header: "Featured",
      cell: ({ row }) => <BooleanBadge value={row.original.featured} />,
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
              handleEdit(row.original);
            }}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const handleClearFilters = () => {
    setSelectedCategory("all");
    setSelectedOwnership("all");
    setSelectedSupplier("all");
    setSortBy("none");
    setPage(1);
  };

  return (
    <>
      <div className="space-y-3 w-full h-full">
        {/* Filter Sheet */}
        <Sheet open={filterSheetOpen} onOpenChange={setFilterSheetOpen}>
          <SheetContent className="w-full sm:max-w-md overflow-y-auto flex flex-col">
            <SheetHeader className="border-b">
              <SheetTitle>Filter Products</SheetTitle>
              <SheetDescription>
                Filter products by category, ownership, supplier, or sort order
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-4">
              <div className="space-y-3">
                {/* Category Filter */}
                <div className="space-y-1">
                  <Label className="text-sm">Category</Label>
                  <Select
                    value={selectedCategory}
                    onValueChange={setSelectedCategory}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {categories.map((category) => (
                        <SelectItem key={category._id} value={category._id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Current Ownership Filter */}
                <div className="space-y-1">
                  <Label className="text-sm">Current Ownership</Label>
                  <Select
                    value={selectedOwnership}
                    onValueChange={setSelectedOwnership}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="All Ownerships" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Ownerships</SelectItem>
                      {ownerships.map((ownership) => (
                        <SelectItem key={ownership._id} value={ownership._id}>
                          {ownership.ownershipName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Supplier Filter */}
                <div className="space-y-1">
                  <Label className="text-sm">Supplier</Label>
                  <Select
                    value={selectedSupplier}
                    onValueChange={setSelectedSupplier}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="All Suppliers" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Suppliers</SelectItem>
                      {suppliers.map((supplier) => (
                        <SelectItem key={supplier._id} value={supplier._id}>
                          {supplier.name}{" "}
                          {supplier.supplierCode
                            ? `(${supplier.supplierCode})`
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Sort By Filter */}
                <div className="space-y-1">
                  <Label className="text-sm">Sort By</Label>
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="No Sorting" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Sorting</SelectItem>
                      <SelectItem value="price-asc">
                        Price: Low to High
                      </SelectItem>
                      <SelectItem value="price-desc">
                        Price: High to Low
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <SheetFooter className="border-t pt-4 mt-4 shrink-0">
              <Button
                variant="outline"
                onClick={handleClearFilters}
              >
                Clear Filters
              </Button>
              <SheetClose asChild>
                <Button variant="default">Close</Button>
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent className="w-full sm:max-w-2xl overflow-y-auto flex flex-col">
            <SheetHeader className="border-b">
              <SheetTitle>
                {editingProduct ? "Edit Product" : "Add New Product"}
              </SheetTitle>
              <SheetDescription>
                {editingProduct
                  ? "Update product information"
                  : "Create a new product in your inventory"}
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-4">
              <ProductForm
                ref={formRef}
                product={editingProduct}
                onSuccess={handleFormSuccess}
                onLoadingChange={setFormLoading}
              />
            </div>
            <SheetFooter className="border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={formLoading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={formLoading}
                onClick={() => {
                  formRef.current?.submit();
                }}
              >
                {formLoading
                  ? "Saving..."
                  : editingProduct
                    ? "Update Product"
                    : "Create Product"}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          customSearch={
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by item name..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="pl-8 w-full"
                />
              </div>
              <Button size="sm" onClick={handleSearch}>
                Search
              </Button>
              {search && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    setPage(1);
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          }
          leftActions={
            <>
              <Button variant="default" onClick={handleAddProduct}>
                <Plus className="mr-2 h-4 w-4" />
                Add Product
              </Button>
              <Button variant="outline" onClick={() => setFilterSheetOpen(true)}>
                <Filter className="h-4 w-4" />
                Filter
              </Button>
            </>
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
    </>
  );
};

export default ProductsPage;
