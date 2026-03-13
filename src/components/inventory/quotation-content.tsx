"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable } from "@/components/ui/data-table";
import React, { useState, useEffect } from "react";
import { useUser } from "@clerk/nextjs";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ProductDetails } from "@/components/inventory/product-details";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, X, FileText } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { generateQuotationPDF } from "@/components/inventory/quotation-pdf";

interface Product {
  _id: string;
  itemName: string;
  sku: string;
  description?: string;
  price: number;
  gstRate?: number;
  discount?: number;
  maxDiscount?: number;
  margin?: number;
  productType?: string;
  featured?: boolean;
  categoryName?: string;
  inclusions?: Array<string | { productId: string; quantity?: number }>;
}

interface SelectedProduct {
  product: Product;
  quantity: number;
  discount: number;
}

interface Category {
  _id: string;
  name: string;
  description?: string;
}

interface ProductsByCategory {
  category: Category | null;
  products: Product[];
}

export default function QuotationContent() {
  const { user } = useUser();
  const [productsByCategory, setProductsByCategory] = useState<
    ProductsByCategory[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<
    Map<string, SelectedProduct>
  >(new Map());
  const [quotationNumber, setQuotationNumber] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [quotationSheetOpen, setQuotationSheetOpen] = useState(false);
  const [kindAttention, setKindAttention] = useState("");
  const [subject, setSubject] = useState("Quotation for Products");

  // Fetch products and categories
  useEffect(() => {
    async function fetchProducts() {
      try {
        const response = await fetch("/api/inventory/products?limit=1000");
        if (!response.ok) {
          throw new Error("Failed to fetch products");
        }
        const data = await response.json();
        const products: Product[] = data.data || [];

        const responseCategories = await fetch(
          "/api/inventory/categories?limit=1000"
        );
        if (!responseCategories.ok) {
          throw new Error("Failed to fetch categories");
        }
        const categoriesData = await responseCategories.json();
        const categories = categoriesData.data || [];

        const categoryMap = new Map<string, Category>();
        categories.forEach((cat: Category) => {
          categoryMap.set(cat._id, cat);
        });

        const productsByCategoryMap: Record<string, ProductsByCategory> = {};

        categories.forEach((cat: Category) => {
          productsByCategoryMap[cat._id] = {
            category: cat,
            products: [],
          };
        });

        products.forEach((product: any) => {
          // Ensure all product fields are properly mapped
          const mappedProduct: Product = {
            _id: product._id,
            itemName: product.itemName,
            sku: product.sku || "",
            description: product.description,
            price: product.price || 0,
            gstRate: product.gstRate || 0,
            discount: product.discount || 0,
            maxDiscount: product.maxDiscount || product.discount || 0,
            margin: product.margin || 0,
            productType: product.productType,
            featured: product.featured || false,
            inclusions: product.inclusions || [],
          };

          const categoryId = product.categoryId;
          if (categoryId) {
            if (!productsByCategoryMap[categoryId]) {
              const cat = categoryMap.get(categoryId);
              productsByCategoryMap[categoryId] = {
                category: cat || null,
                products: [],
              };
            }
            productsByCategoryMap[categoryId].products.push({
              ...mappedProduct,
              categoryName:
                categoryMap.get(categoryId)?.name || "Uncategorized",
            });
          } else {
            if (!productsByCategoryMap["uncategorized"]) {
              productsByCategoryMap["uncategorized"] = {
                category: null,
                products: [],
              };
            }
            productsByCategoryMap["uncategorized"].products.push({
              ...mappedProduct,
              categoryName: "Uncategorized",
            });
          }
        });

        const result = Object.values(productsByCategoryMap)
          .filter((group) => group.products.length > 0)
          .sort((a, b) => {
            const nameA = a.category?.name || "";
            const nameB = b.category?.name || "";
            return nameA.localeCompare(nameB);
          });

        setProductsByCategory(result);
      } catch (error) {
        console.error("Error fetching products:", error);
        toast.error("Failed to load products");
      } finally {
        setLoading(false);
      }
    }

    fetchProducts();
  }, []);

  // Calculate selectedProductsArray early for button rendering
  const selectedProductsArray = Array.from(selectedProducts.values());

  // Calculate price with margin (before GST)
  const calculatePriceWithMargin = (price: number, margin: number = 0) => {
    return price * (1 + margin / 100);
  };

  // Generate default quotation number from company initials + timestamp
  useEffect(() => {
    const initials = "QO";
    const stamp = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const ts = `${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(
      stamp.getDate()
    )}-${pad(stamp.getHours())}${pad(stamp.getMinutes())}${pad(
      stamp.getSeconds()
    )}`;
    setQuotationNumber(`${initials}-${ts}`);
  }, []);

  // Calculate price after discount
  const calculatePriceAfterDiscount = (price: number, discount: number = 0) => {
    return price * (1 - discount / 100);
  };

  // Calculate final price: (Price × Margin) - Discount + GST
  const calculateFinalPrice = (
    price: number,
    margin: number = 0,
    discount: number = 0,
    gstRate: number = 0
  ) => {
    const priceWithMargin = calculatePriceWithMargin(price, margin);
    const priceAfterDiscount = calculatePriceAfterDiscount(
      priceWithMargin,
      discount
    );
    return priceAfterDiscount * (1 + gstRate / 100);
  };

  // Flatten products and add category name
  const allProducts: Product[] = productsByCategory.flatMap((group) =>
    group.products.map((product) => ({
      ...product,
      categoryName: group.category?.name || "Uncategorized",
    }))
  );

  // Get unique categories
  const categories = React.useMemo(() => {
    const cats = productsByCategory
      .map((group) => group.category)
      .filter((cat): cat is Category => cat !== null);
    return cats;
  }, [productsByCategory]);

  // Filter products by selected category
  const filteredProducts = React.useMemo(() => {
    if (selectedCategory === "all") {
      return allProducts;
    }
    return allProducts.filter(
      (product) => product.categoryName === selectedCategory
    );
  }, [allProducts, selectedCategory]);

  const handleProductToggle = (product: Product, checked: boolean) => {
    setSelectedProducts((prev) => {
      const newMap = new Map(prev);
      if (checked) {
        newMap.set(product._id, {
          product,
          quantity: 1,
          discount: product.discount || 0,
        });
      } else {
        newMap.delete(product._id);
      }
      return newMap;
    });
  };

  const updateSelectedProduct = (
    productId: string,
    updates: Partial<SelectedProduct>
  ) => {
    setSelectedProducts((prev) => {
      const newMap = new Map(prev);
      const existing = newMap.get(productId);
      if (existing) {
        newMap.set(productId, { ...existing, ...updates });
      }
      return newMap;
    });
  };

  // Sync table row selection with our state
  useEffect(() => {
    // This effect ensures the table's row selection state stays in sync
    // The actual selection is managed by selectedProducts state
  }, [selectedProducts]);

  const columns: ColumnDef<Product>[] = [
    {
      id: "select",
      header: ({ table }) => {
        const allSelected = table
          .getRowModel()
          .rows.every((row) => selectedProducts.has(row.original._id));
        const someSelected = table
          .getRowModel()
          .rows.some((row) => selectedProducts.has(row.original._id));
        return (
          <Checkbox
            checked={
              allSelected ? true : someSelected ? "indeterminate" : false
            }
            onCheckedChange={(value) => {
              table.getRowModel().rows.forEach((row) => {
                handleProductToggle(row.original, !!value);
              });
            }}
            onClick={(e) => e.stopPropagation()}
            aria-label="Select all"
          />
        );
      },
      cell: ({ row }) => {
        const product = row.original;
        const isSelected = selectedProducts.has(product._id);
        return (
          <Checkbox
            checked={isSelected}
            onCheckedChange={(checked) => {
              handleProductToggle(product, !!checked);
            }}
            onClick={(e) => e.stopPropagation()}
            aria-label="Select row"
          />
        );
      },
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "itemName",
      header: "Item Name",
      cell: ({ row }) => {
        const product = row.original;
        return (
          <div className="flex items-center gap-2">
            <span className="font-medium">{product.itemName}</span>
            {product.featured && (
              <Badge variant="default" className="text-xs">
                Featured
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "sku",
      header: "SKU",
      cell: ({ row }) => {
        return (
          <span className="text-sm text-muted-foreground">
            {row.original.sku || "-"}
          </span>
        );
      },
    },
    {
      accessorKey: "categoryName",
      header: "Category",
      cell: ({ row }) => {
        return (
          <span className="text-sm">
            {row.original.categoryName || "Uncategorized"}
          </span>
        );
      },
    },
    {
      accessorKey: "price",
      header: () => <div className="text-right">Base Price</div>,
      cell: ({ row }) => {
        const price = row.original.price;
        return (
          <div className="text-right font-medium">
            ₹{(price || 0).toFixed(2)}
          </div>
        );
      },
    },
    {
      id: "gstRate",
      header: () => <div className="text-right">GST Rate</div>,
      cell: ({ row }) => {
        const gstRate = row.original.gstRate || 0;
        return (
          <div className="text-right">
            {gstRate > 0 ? (
              `${gstRate.toFixed(1)}%`
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
          </div>
        );
      },
    },
    {
      id: "finalPrice",
      header: () => <div className="text-right font-semibold">Final Price</div>,
      cell: ({ row }) => {
        const { price, margin = 0, discount = 0, gstRate = 0 } = row.original;
        const finalPrice = calculateFinalPrice(
          price,
          margin,
          discount,
          gstRate
        );
        return (
          <div className="text-right font-semibold text-primary">
            ₹{finalPrice.toFixed(2)}
          </div>
        );
      },
    },
  ];

  const handleDownloadPDF = async () => {
    if (selectedProductsArray.length === 0) {
      toast.error("Please select at least one product");
      return;
    }

    try {
      // Fetch company info and employee info before generating PDF
      let companyInfo = null;
      let employeeInfo = null;

      try {
        const companyResponse = await fetch("/api/company/info");
        if (companyResponse.ok) {
          const companyData = await companyResponse.json();
          companyInfo = companyData.data;
        }
      } catch (error) {
        console.warn("Failed to fetch company info:", error);
      }

      // Fetch current user's employee info using Clerk
      try {
        // Get user email from Clerk hook (we'll need to use it in component)
        // For now, fetch employee info if we have user email
        const userEmail = user?.primaryEmailAddress?.emailAddress;
        if (userEmail) {
          const employeeResponse = await fetch(
            `/api/hr/employees?email=${encodeURIComponent(userEmail)}`
          );
          if (employeeResponse.ok) {
            const employeeData = await employeeResponse.json();
            employeeInfo = employeeData.employee;
          }
        }
      } catch (error) {
        console.warn("Failed to fetch employee info:", error);
      }

      await generateQuotationPDF({
        selectedProducts: selectedProductsArray,
        quotationNumber: quotationNumber || `QT-${Date.now()}`,
        quotationDate: new Date(),
        kindAttention: kindAttention || undefined,
        subject: subject || "Quotation for Products",
        companyInfo,
        employeeInfo,
        allProducts, // Pass all products to resolve inclusion names
      });
      toast.success("Quotation PDF generated successfully");
      setQuotationSheetOpen(false);
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Failed to generate PDF");
    }
  };

  if (loading) {
    return (
      <div className="flex gap-6 w-full p-4 md:p-6 h-full">
        <div className="flex-1 space-y-6 min-w-0">
          {/* Toolbar Skeleton */}
          <div className="flex items-center justify-between">
            <Skeleton className="h-10 w-[250px]" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-10 w-[180px]" />
              <Skeleton className="h-10 w-[120px]" />
            </div>
          </div>

          {/* Table Skeleton */}
          <div className="rounded-md border bg-card">
            {/* Header */}
            <div className="border-b p-4">
              <div className="flex gap-4">
                <Skeleton className="h-4 w-[30px]" /> {/* Checkbox */}
                <Skeleton className="h-4 flex-1" /> {/* Item Name */}
                <Skeleton className="h-4 w-[100px]" /> {/* SKU */}
                <Skeleton className="h-4 w-[120px]" /> {/* Category */}
                <Skeleton className="h-4 w-[100px]" /> {/* Base Price */}
                <Skeleton className="h-4 w-[80px]" /> {/* GST */}
                <Skeleton className="h-4 w-[100px]" /> {/* Final Price */}
              </div>
            </div>
            {/* Rows */}
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="border-b p-4 last:border-0 hover:bg-muted/50">
                <div className="flex items-center gap-4">
                  <Skeleton className="h-4 w-[30px]" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-[70%]" />
                  </div>
                  <Skeleton className="h-4 w-[100px]" />
                  <Skeleton className="h-4 w-[120px]" />
                  <Skeleton className="h-4 w-[100px]" />
                  <Skeleton className="h-4 w-[80px]" />
                  <Skeleton className="h-4 w-[100px]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-6 w-full p-4 md:p-6 h-full">
      <div className="flex-1 space-y-6 min-w-0">
        <DataTable
          columns={columns}
          data={filteredProducts}
          searchKey="itemName"
          searchPlaceholder="Search products..."
          onRowClick={(row) => {
            setSelected(row);
            setDetailsOpen(true);
          }}
          leftActions={
            <Select
              value={selectedCategory}
              onValueChange={setSelectedCategory}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category._id} value={category.name}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
          rightActions={
            <Button
              onClick={() => {
                if (selectedProductsArray.length === 0) {
                  toast.error("Please select at least one product");
                  return;
                }
                setQuotationSheetOpen(true);
              }}
              disabled={selectedProductsArray.length === 0}
              className="gap-2"
            >
              <FileText className="h-4 w-4" />
              Generate
            </Button>
          }
        />

        {selected && (
          <Sheet open={detailsOpen} onOpenChange={setDetailsOpen}>
            <SheetContent className="w-full sm:max-w-2xl flex flex-col">
              <SheetHeader>
                <SheetTitle>Product Details</SheetTitle>
                <SheetDescription>
                  Full information for {selected.itemName}
                </SheetDescription>
              </SheetHeader>
              <ScrollArea className="flex-1 min-h-0 px-4">
                <div className="py-4">
                  <ProductDetails
                    product={selected as any}
                    products={allProducts}
                  />
                </div>
              </ScrollArea>
            </SheetContent>
          </Sheet>
        )}
      </div>

      {/* Generate Quotation Sheet */}
      <Sheet open={quotationSheetOpen} onOpenChange={setQuotationSheetOpen}>
        <SheetContent className="w-full sm:max-w-2xl flex flex-col">
          <SheetHeader>
            <SheetTitle>Generate Quotation</SheetTitle>
            <SheetDescription>
              Review and configure your quotation details
            </SheetDescription>
          </SheetHeader>
          <ScrollArea className="flex-1 min-h-0 px-4">
            <div className="space-y-4">
              {/* Input Fields */}
              <div>
                <Label htmlFor="quotation-number">Quotation Number</Label>
                <Input
                  id="quotation-number"
                  placeholder="Auto-generated"
                  value={quotationNumber}
                  onChange={(e) => setQuotationNumber(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="kind-attention">Kind Attention</Label>
                <Input
                  id="kind-attention"
                  placeholder="Enter kind attention..."
                  value={kindAttention}
                  onChange={(e) => setKindAttention(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  placeholder="Enter subject..."
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1"
                />
              </div>

              {/* Products Table */}
              <div>
                <Label className="text-base font-semibold mb-4 block">
                  Selected Products ({selectedProductsArray.length})
                </Label>
                <div className="border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>S.No</TableHead>
                        <TableHead>Item Name</TableHead>
                        <TableHead className="text-center">Quantity</TableHead>
                        <TableHead className="text-center">
                          Discount (%)
                        </TableHead>
                        <TableHead className="text-right">Unit Price</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedProductsArray.map((selectedItem, index) => {
                        const { product, quantity, discount } = selectedItem;
                        const maxDiscount =
                          product.maxDiscount || product.discount || 0;
                        const finalPrice = calculateFinalPrice(
                          product.price,
                          product.margin || 0,
                          discount,
                          product.gstRate || 0
                        );
                        const totalPrice = finalPrice * quantity;

                        return (
                          <React.Fragment key={product._id}>
                            <TableRow>
                              <TableCell className="font-medium">
                                {index + 1}
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">
                                    {product.itemName}
                                  </div>
                                  {product.sku && (
                                    <div className="text-xs text-muted-foreground">
                                      SKU: {product.sku}
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  min="1"
                                  value={quantity}
                                  onChange={(e) => {
                                    const newQty = Math.max(
                                      1,
                                      parseInt(e.target.value) || 1
                                    );
                                    updateSelectedProduct(product._id, {
                                      quantity: newQty,
                                    });
                                  }}
                                  className="w-20 h-8 text-center"
                                />
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  min="0"
                                  max={maxDiscount}
                                  step="0.1"
                                  value={discount}
                                  onChange={(e) => {
                                    const newDiscount = Math.max(
                                      0,
                                      Math.min(
                                        maxDiscount,
                                        parseFloat(e.target.value) || 0
                                      )
                                    );
                                    updateSelectedProduct(product._id, {
                                      discount: newDiscount,
                                    });
                                  }}
                                  className="w-20 h-8 text-center"
                                />
                              </TableCell>
                              <TableCell className="text-right">
                                ₹{finalPrice.toFixed(2)}
                              </TableCell>
                              <TableCell className="text-right font-semibold">
                                ₹{totalPrice.toFixed(2)}
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0"
                                  onClick={() => {
                                    setSelectedProducts((prev) => {
                                      const newMap = new Map(prev);
                                      newMap.delete(product._id);
                                      return newMap;
                                    });
                                  }}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                            {/* Inclusions Row */}
                            {product.inclusions &&
                              product.inclusions.length > 0 && (
                                <TableRow className="bg-muted/30">
                                  <TableCell />
                                  <TableCell colSpan={5}>
                                    <div className="space-y-1">
                                      <div className="text-xs font-semibold text-muted-foreground">
                                        Inclusions:
                                      </div>
                                      <div className="flex flex-wrap gap-2">
                                        {product.inclusions.map(
                                          (
                                            inc: string | { productId?: string; productName?: string; text?: string; quantity?: number },
                                            idx
                                          ) => {
                                            const qty =
                                              inc &&
                                                typeof inc === "object" &&
                                                inc.quantity !== undefined
                                                ? Number(inc.quantity) || 1
                                                : 1;

                                            let name = "";
                                            if (inc && typeof inc === "object") {
                                              name =
                                                inc.productName ||
                                                inc.text ||
                                                "";
                                              if (!name && inc.productId) {
                                                const found = allProducts.find(
                                                  (p) =>
                                                    p._id.toString() ===
                                                    inc.productId?.toString()
                                                );
                                                name =
                                                  found?.itemName ||
                                                  `Product ID: ${inc.productId}`;
                                              }
                                            } else if (typeof inc === "string") {
                                              name = inc;
                                            }

                                            name = name || "Inclusion";

                                            return (
                                              <Badge
                                                key={idx}
                                                variant="outline"
                                                className="text-xs"
                                              >
                                                {name}
                                                {qty ? ` × ${qty}` : ""}
                                              </Badge>
                                            );
                                          }
                                        )}
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell />
                                </TableRow>
                              )}
                          </React.Fragment>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          </ScrollArea>
          <SheetFooter className="flex flex-col gap-2 shrink-0">
            <Button onClick={handleDownloadPDF} className="gap-2">
              <Download className="h-4 w-4" />
              Download PDF
            </Button>
            <Button
              variant="outline"
              onClick={() => setQuotationSheetOpen(false)}
            >
              Close
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
