"use client";

import * as React from "react";
import { useEffect, useState, useImperativeHandle } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Package,
  DollarSign,
  Warehouse,
  Image,
  FileText,
  Search,
  X,
} from "lucide-react";

interface ProductFormProps {
  product?: any;
  onSuccess: () => void;
  onLoadingChange?: (loading: boolean) => void;
}

export interface ProductFormRef {
  submit: () => void;
}

export const ProductForm = React.forwardRef<ProductFormRef, ProductFormProps>(
  ({ product, onSuccess, onLoadingChange }, ref) => {
    const [categories, setCategories] = useState<any[]>([]);
    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [ownerships, setOwnerships] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [productsLoading, setProductsLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [customInclusionText, setCustomInclusionText] = useState("");
    const [customInclusionQty, setCustomInclusionQty] = useState<number>(1);

    const {
      register,
      handleSubmit,
      formState: { errors },
      setValue,
      watch,
      getValues,
    } = useForm({
      defaultValues: product || {
        itemName: "",
        sku: "",
        description: "",
        productType: "",
        categoryId: "",
        subCategoryId: "",
        supplierIds: [],
        current_ownership: "",
        unit: "",
        price: 0,
        gstRate: 0,
        discount: 0,
        maxDiscount: 0,
        margin: 0,
        reorderValue: 0,
        isActive: true,
        featured: false,
        stock: [],
        images: [],
        specifications: [],
        tags: [],
        inclusions: [],
        seoMetadata: {
          metaTitle: "",
          metaDescription: "",
          keywords: [],
        },
        hsnCode: "",
      },
    });

    const formRef = React.useRef<HTMLFormElement>(null);

    useImperativeHandle(ref, () => ({
      submit: () => {
        handleSubmit(onSubmit)();
      },
    }));

    useEffect(() => {
      if (product) {
        Object.keys(product).forEach((key) => {
          if (key === "categoryId" || key === "current_ownership") {
            setValue(key, product[key]?.toString() || "");
          } else if (key === "supplierIds") {
            setValue(key, product[key]?.map((id: any) => id.toString()) || []);
          } else if (key === "tags") {
            setValue(key, Array.isArray(product[key]) ? product[key] : []);
          } else if (key === "inclusions") {
            // Normalize inclusions to productName + quantity for initial form state
            const inclusions = Array.isArray(product[key])
              ? product[key]
                .map((inc: any) => {
                  const qty =
                    inc?.quantity !== undefined
                      ? Number(inc.quantity) || 1
                      : 1;
                  if (inc && typeof inc === "object" && inc.productName) {
                    return {
                      productName: String(inc.productName),
                      quantity: qty,
                    };
                  }
                  if (inc && typeof inc === "object" && inc.text) {
                    return { productName: String(inc.text), quantity: qty };
                  }
                  if (
                    inc &&
                    typeof inc === "object" &&
                    (inc.productId || inc._id)
                  ) {
                    return {
                      productName:
                        inc.itemName ||
                        inc.name ||
                        inc.productId ||
                        inc._id ||
                        "",
                      quantity: qty,
                    };
                  }
                  if (typeof inc === "string") {
                    return { productName: inc, quantity: qty };
                  }
                  return null;
                })
                .filter((inc: any) => inc && inc.productName)
              : [];
            setValue(key, inclusions);
          } else if (key === "stock") {
            const parsedStock = (product.stock || []).map((s: any) => ({
              ...s,
              baseQuantity: Number(s.quantity) || 0,
              addQuantity: 0,
            }));
            setValue("stock", parsedStock);
          } else if (key === "seoMetadata") {
            setValue("seoMetadata.metaTitle", product[key]?.metaTitle || "");
            setValue(
              "seoMetadata.metaDescription",
              product[key]?.metaDescription || ""
            );
            setValue("seoMetadata.keywords", product[key]?.keywords || []);
          } else {
            setValue(key, product[key]);
          }
        });
      }
    }, [product, setValue]);

    useEffect(() => {
      setProductsLoading(true);
      Promise.allSettled([
        fetch("/api/inventory/categories?limit=1000").then((r) => {
          if (!r.ok) throw new Error(`Categories API returned ${r.status}`);
          return r.json();
        }),
        fetch("/api/inventory/suppliers?limit=1000").then((r) => {
          if (!r.ok) throw new Error(`Suppliers API returned ${r.status}`);
          return r.json();
        }),
        fetch("/api/inventory/ownerships?limit=1000").then((r) => {
          if (!r.ok) throw new Error(`Ownerships API returned ${r.status}`);
          return r.json();
        }),
        fetch("/api/inventory/warehouses?limit=1000").then((r) => {
          if (!r.ok) throw new Error(`Warehouses API returned ${r.status}`);
          return r.json();
        }),
        fetch("/api/inventory/products?limit=1000").then((r) => {
          if (!r.ok) throw new Error(`Products API returned ${r.status}`);
          return r.json();
        }),
      ]).then((results) => {
        // Handle each result independently
        const [catsResult, suppsResult, ownsResult, whsResult, prodsResult] =
          results;

        if (catsResult.status === "fulfilled") {
          setCategories(catsResult.value.data || []);
        } else {
          console.error("Error fetching categories:", catsResult.reason);
        }

        if (suppsResult.status === "fulfilled") {
          setSuppliers(suppsResult.value.data || []);
        } else {
          console.error("Error fetching suppliers:", suppsResult.reason);
        }

        if (ownsResult.status === "fulfilled") {
          setOwnerships(ownsResult.value.data || []);
        } else {
          console.error("Error fetching ownerships:", ownsResult.reason);
        }

        if (whsResult.status === "fulfilled") {
          setWarehouses(whsResult.value.data || []);
        } else {
          console.error("Error fetching warehouses:", whsResult.reason);
        }

        if (prodsResult.status === "fulfilled") {
          const productsData =
            prodsResult.value.data || prodsResult.value || [];
          setProducts(productsData);
        } else {
          console.error("Error fetching products:", prodsResult.reason);
          toast.error("Failed to load products. Please refresh the page.");
        }

        setProductsLoading(false);
      });
    }, []);

    // Auto-adjust discount if maxDiscount is reduced below current discount
    const maxDiscount = watch("maxDiscount");
    const discount = watch("discount");
    useEffect(() => {
      if (
        maxDiscount !== undefined &&
        maxDiscount >= 0 &&
        discount !== undefined &&
        discount > maxDiscount
      ) {
        setValue("discount", maxDiscount, { shouldValidate: true });
        toast.warning(
          `Discount has been adjusted to ${maxDiscount}% to match Max Discount limit.`
        );
      }
    }, [maxDiscount, setValue]); // Only watch maxDiscount to avoid loops

    const onSubmit = async (data: any) => {
      setLoading(true);
      onLoadingChange?.(true);
      try {
        // Validate discount doesn't exceed maxDiscount
        if (data.maxDiscount !== undefined && data.discount !== undefined) {
          if (data.discount > data.maxDiscount) {
            toast.error(
              `Discount (${data.discount}%) cannot exceed Max Discount (${data.maxDiscount}%)`
            );
            setLoading(false);
            onLoadingChange?.(false);
            return;
          }
        }

        const url = product
          ? `/api/inventory/products/${product._id}`
          : "/api/inventory/products";
        const method = product ? "PUT" : "POST";

        // Normalize tags from comma-separated string input if needed
        if (typeof data.tags === "string") {
          data.tags = data.tags
            .split(",")
            .map((t: string) => t.trim())
            .filter((t: string) => t.length > 0);
        }
        // Normalize seo keywords if string
        if (data.seoMetadata && typeof data.seoMetadata.keywords === "string") {
          data.seoMetadata.keywords = data.seoMetadata.keywords
            .split(",")
            .map((k: string) => k.trim())
            .filter((k: string) => k.length > 0);
        }
        // Clean specifications
        if (Array.isArray(data.specifications)) {
          data.specifications = data.specifications.filter(
            (s: any) => s && (s.key || s.value)
          );
        }
        // Clean images
        if (Array.isArray(data.images)) {
          data.images = data.images.filter((img: any) => img && img.url);
        }
        // Clean inclusions - normalize to productName + quantity only
        if (Array.isArray(data.inclusions)) {
          data.inclusions = data.inclusions
            .map((inc: any) => {
              const qty =
                inc?.quantity !== undefined ? Number(inc.quantity) || 1 : 1;
              // Direct text inclusion
              if (inc && typeof inc === "object" && inc.text) {
                return { productName: String(inc.text), quantity: qty };
              }
              // New shape already productName
              if (inc && typeof inc === "object" && inc.productName) {
                return { productName: String(inc.productName), quantity: qty };
              }
              // Old shapes with productId/_id: resolve to name if we can
              const productId =
                (inc &&
                  typeof inc === "object" &&
                  (inc.productId || inc._id)) ||
                (typeof inc === "string" ? inc : null);
              if (productId) {
                const found = products.find(
                  (p) => p?._id?.toString() === productId.toString()
                );
                const name =
                  found?.itemName ||
                  found?.name ||
                  inc?.itemName ||
                  inc?.text ||
                  productId.toString();
                return { productName: String(name), quantity: qty };
              }
              // Fallback if it's a raw string
              if (typeof inc === "string" && inc.length > 0) {
                return { productName: inc, quantity: qty };
              }
              return null;
            })
            .filter((inc: any) => inc !== null && inc.productName);
        }

        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (response.ok) {
          toast.success(
            product
              ? "Product updated successfully"
              : "Product created successfully"
          );
          onSuccess();
        } else {
          const error = await response.json();
          toast.error(error.error || "Failed to save product");
        }
      } catch (error) {
        toast.error("Failed to save product");
      } finally {
        setLoading(false);
        onLoadingChange?.(false);
      }
    };

    return (
      <form
        ref={formRef}
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6"
      >
        <Tabs defaultValue="basic" className="w-full">
          <TabsList className="grid w-full grid-cols-6 h-auto p-1">
            <TabsTrigger value="basic" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              <span className="hidden sm:inline">Basic</span>
            </TabsTrigger>
            <TabsTrigger value="pricing" className="flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              <span className="hidden sm:inline">Pricing</span>
            </TabsTrigger>
            <TabsTrigger value="inventory" className="flex items-center gap-2">
              <Warehouse className="h-4 w-4" />
              <span className="hidden sm:inline">Inventory</span>
            </TabsTrigger>
            <TabsTrigger value="media" className="flex items-center gap-2">
              <Image className="h-4 w-4" />
              <span className="hidden sm:inline">Media</span>
            </TabsTrigger>
            <TabsTrigger value="details" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Details</span>
            </TabsTrigger>
            <TabsTrigger value="seo" className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">SEO</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="itemName">Item Name *</Label>
                <Input
                  id="itemName"
                  {...register("itemName", { required: true })}
                />
                {errors.itemName && (
                  <p className="text-sm text-destructive">
                    Item name is required
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="sku">SKU *</Label>
                <Input id="sku" {...register("sku", { required: true })} />
                {errors.sku && (
                  <p className="text-sm text-destructive">SKU is required</p>
                )}
              </div>


              <div className="space-y-1">
                <Label htmlFor="productType">Product Type</Label>
                <Select
                  value={watch("productType") || ""}
                  onValueChange={(value) => setValue("productType", value)}
                >
                  <SelectTrigger id="productType" className="w-full">
                    <SelectValue placeholder="Select product type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Physical">Physical</SelectItem>
                    <SelectItem value="Digital">Digital</SelectItem>
                    <SelectItem value="Service">Service</SelectItem>
                    <SelectItem value="Subscription">Subscription</SelectItem>
                    <SelectItem value="Bundle">Bundle</SelectItem>
                    <SelectItem value="Rental">Rental</SelectItem>
                    <SelectItem value="Consumable">Consumable</SelectItem>
                    <SelectItem value="Raw Material">Raw Material</SelectItem>
                    <SelectItem value="Semi-Finished">Semi-Finished</SelectItem>
                    <SelectItem value="Asset">Asset</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hsnCode">HSN/SAC Code</Label>
                <Input id="hsnCode" {...register("hsnCode")} placeholder="Enter HSN or SAC code" />
              </div>

              <div className="space-y-1">
                <Label htmlFor="categoryId">Category</Label>
                <Select
                  value={watch("categoryId")}
                  onValueChange={(value) => {
                    setValue("categoryId", value);
                    setValue("subCategoryId", ""); // reset subcategory when category changes
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat._id} value={cat._id.toString()}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="subCategoryId">Sub Category</Label>
                <Select
                  value={watch("subCategoryId")}
                  onValueChange={(value) => setValue("subCategoryId", value)}
                  disabled={!watch("categoryId")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select sub category" />
                  </SelectTrigger>
                  <SelectContent>
                    {(categories.find(c => c._id.toString() === watch("categoryId"))?.subcategories || []).map((subCatName: string, i: number) => (
                      <SelectItem key={i} value={subCatName}>
                        {subCatName}
                      </SelectItem>
                    ))}
                    {!(categories.find(c => c._id.toString() === watch("categoryId"))?.subcategories?.length) && (
                      <SelectItem value="none" disabled>No subcategories</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="current_ownership">Current Ownership</Label>
                <Select
                  value={watch("current_ownership")}
                  onValueChange={(value) =>
                    setValue("current_ownership", value)
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select ownership" />
                  </SelectTrigger>
                  <SelectContent>
                    {ownerships.map((own) => (
                      <SelectItem key={own._id} value={own._id.toString()}>
                        {own.ownershipName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="unit">Unit</Label>
                <Select
                  value={watch("unit") || ""}
                  onValueChange={(value) => setValue("unit", value)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mg">mg (Milligram)</SelectItem>
                    <SelectItem value="g">g (Gram)</SelectItem>
                    <SelectItem value="kg">kg (Kilogram)</SelectItem>
                    <SelectItem value="ml">ml (Milliliter)</SelectItem>
                    <SelectItem value="l">l (Liter)</SelectItem>
                    <SelectItem value="pcs">pcs (Pieces)</SelectItem>
                    <SelectItem value="box">box (Box)</SelectItem>
                    <SelectItem value="pack">pack (Pack)</SelectItem>
                    <SelectItem value="dozen">dozen (Dozen)</SelectItem>
                    <SelectItem value="carton">carton (Carton)</SelectItem>
                    <SelectItem value="bottle">bottle (Bottle)</SelectItem>
                    <SelectItem value="can">can (Can)</SelectItem>
                    <SelectItem value="jar">jar (Jar)</SelectItem>
                    <SelectItem value="tube">tube (Tube)</SelectItem>
                    <SelectItem value="sachet">sachet (Sachet)</SelectItem>
                    <SelectItem value="roll">roll (Roll)</SelectItem>
                    <SelectItem value="meter">meter (Meter)</SelectItem>
                    <SelectItem value="cm">cm (Centimeter)</SelectItem>
                    <SelectItem value="m">m (Meter)</SelectItem>
                    <SelectItem value="ft">ft (Feet)</SelectItem>
                    <SelectItem value="inch">inch (Inch)</SelectItem>
                    <SelectItem value="sqft">sqft (Square Feet)</SelectItem>
                    <SelectItem value="sqm">sqm (Square Meter)</SelectItem>
                    <SelectItem value="cft">cft (Cubic Feet)</SelectItem>
                    <SelectItem value="cum">cum (Cubic Meter)</SelectItem>
                    <SelectItem value="set">set (Set)</SelectItem>
                    <SelectItem value="pair">pair (Pair)</SelectItem>
                    <SelectItem value="unit">unit (Unit)</SelectItem>
                    <SelectItem value="lot">lot (Lot)</SelectItem>
                    <SelectItem value="bundle">bundle (Bundle)</SelectItem>
                    <SelectItem value="ream">ream (Ream)</SelectItem>
                    <SelectItem value="sheet">sheet (Sheet)</SelectItem>
                    <SelectItem value="pad">pad (Pad)</SelectItem>
                    <SelectItem value="book">book (Book)</SelectItem>
                    <SelectItem value="packet">packet (Packet)</SelectItem>
                    <SelectItem value="bag">bag (Bag)</SelectItem>
                    <SelectItem value="sack">sack (Sack)</SelectItem>
                    <SelectItem value="barrel">barrel (Barrel)</SelectItem>
                    <SelectItem value="drum">drum (Drum)</SelectItem>
                    <SelectItem value="tank">tank (Tank)</SelectItem>
                    <SelectItem value="cylinder">cylinder (Cylinder)</SelectItem>
                    <SelectItem value="pallet">pallet (Pallet)</SelectItem>
                    <SelectItem value="case">case (Case)</SelectItem>
                    <SelectItem value="gallon">gallon (Gallon)</SelectItem>
                    <SelectItem value="ounce">ounce (Ounce)</SelectItem>
                    <SelectItem value="pound">pound (Pound)</SelectItem>
                    <SelectItem value="ton">ton (Ton)</SelectItem>
                    <SelectItem value="kgm">kgm (Kilogram Meter)</SelectItem>
                    <SelectItem value="other">other (Other)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

            </div>

            <div className="space-y-1">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                {...register("description")}
                placeholder="Enter product description..."
                className="min-h-[100px]"
              />
            </div>

            <div className="flex items-center gap-6 pt-2">
              <div className="flex items-center gap-2">
                <Switch
                  id="isActive"
                  checked={watch("isActive")}
                  onCheckedChange={(checked) => setValue("isActive", checked)}
                />
                <Label htmlFor="isActive">Active</Label>
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  id="featured"
                  checked={watch("featured")}
                  onCheckedChange={(checked) => setValue("featured", checked)}
                />
                <Label htmlFor="featured">Featured</Label>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="pricing" className="space-y-6 mt-4">

            {/* Base Pricing Section */}
            <div className="rounded-xl border bg-card p-5 space-y-5 shadow-sm">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-primary">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    Pricing
                  </h3>                
                </div>
                <p className="text-sm text-muted-foreground">Manage the base cost and taxation.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="price" className="text-sm font-medium">Base Price (₹)</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    className="text-base font-medium"
                    {...register("price", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="gstRate" className="text-sm font-medium">GST Rate (%)</Label>
                  <div className="relative">
                    <Input
                      id="gstRate"
                      type="number"
                      step="0.01"
                      placeholder="0"
                      className="pl-3 pr-8"
                      {...register("gstRate", { valueAsNumber: true })}
                    />
                    <span className="absolute right-3 top-3 text-muted-foreground">%</span>
                  </div>
                </div>
              </div>

              {/* Price Calculation Summary */}
              <div className="bg-primary/5 dark:bg-primary/10 rounded-lg p-2 flex items-center justify-between border border-primary/10">
                <span className="text-sm font-medium text-foreground">Final Price (Incl. GST)</span>
                <span className="text-lg font-bold tracking-tight text-primary">
                  ₹{((Number(watch("price")) || 0) * (1 + (Number(watch("gstRate")) || 0) / 100)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Discounts and Margins Section */}
            <div className="rounded-xl border bg-card p-5 space-y-5 shadow-sm">
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  Discounts & Margins
                </h3>
                <p className="text-sm text-muted-foreground">Configure acceptable discount bounds and expected margins.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="maxDiscount" className="text-sm font-medium">Max Discount (%)</Label>
                  <div className="relative">
                    <Input
                      id="maxDiscount"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0"
                      className="pl-3 pr-8"
                      {...register("maxDiscount", { valueAsNumber: true })}
                    />
                    <span className="absolute right-3 top-3 text-muted-foreground">%</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Upper limit for discounts.</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="discount" className="text-sm font-medium">Default Discount (%)</Label>
                  <div className="relative">
                    <Input
                      id="discount"
                      type="number"
                      step="0.01"
                      min="0"
                      max={watch("maxDiscount") || undefined}
                      placeholder="0"
                      className="pl-3 pr-8"
                      {...register("discount", {
                        valueAsNumber: true,
                        validate: (value) => {
                          const maxDiscount = watch("maxDiscount");
                          if (maxDiscount !== undefined && maxDiscount > 0) {
                            if (value > maxDiscount) {
                              return `Discount cannot exceed Max Discount (${maxDiscount}%)`;
                            }
                          }
                          return true;
                        },
                      })}
                      onChange={(e) => {
                        const value = parseFloat(e.target.value) || 0;
                        const maxDiscount = watch("maxDiscount");
                        if (
                          maxDiscount !== undefined &&
                          maxDiscount > 0 &&
                          value > maxDiscount
                        ) {
                          setValue("discount", maxDiscount, {
                            shouldValidate: true,
                          });
                          toast.error(
                            `Discount capped at Max Discount (${maxDiscount}%).`
                          );
                        } else {
                          setValue("discount", value, { shouldValidate: true });
                        }
                      }}
                    />
                    <span className="absolute right-3 top-3 text-muted-foreground">%</span>
                  </div>
                  {errors.discount ? (
                    <p className="text-xs font-semibold text-destructive mt-1">
                      {errors.discount.message as string}
                    </p>
                  ) : watch("maxDiscount") ? (
                    <p className="text-xs text-muted-foreground mt-1">
                      Max allowed: <span className="font-semibold text-foreground">{watch("maxDiscount")}%</span>
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="margin" className="text-sm font-medium">Profit Margin (%)</Label>
                  <div className="relative line-clamp-1">
                    <Input
                      id="margin"
                      type="number"
                      step="0.01"
                      placeholder="0"
                      className="pl-3 pr-8 bg-green-50/50 dark:bg-green-950/20 border-green-200 dark:border-green-900 focus-visible:ring-green-500"
                      {...register("margin", { valueAsNumber: true })}
                    />
                    <span className="absolute right-3 top-3 text-muted-foreground">%</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Expected margin goals.</p>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="inventory" className="space-y-4 mt-4">
            {/* Reorder Value Section */}
            <div className="space-y-1">
              <Label htmlFor="reorderValue" className="text-sm font-medium">
                Reorder Value *
              </Label>
              <Input
                id="reorderValue"
                type="number"
                min="0"
                {...register("reorderValue", {
                  valueAsNumber: true,
                  required: "Reorder value is required",
                })}
                placeholder="Minimum stock level"
              />
              <p className="text-xs text-muted-foreground">
                Alert when stock falls below this value
              </p>
              {errors.reorderValue && (
                <p className="text-sm text-destructive">
                  {errors.reorderValue.message as string}
                </p>
              )}
            </div>

            {/* Stock Management Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">
                  Stock Management
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setValue("stock", [
                      ...((watch("stock") as any[]) ?? []),
                      {
                        warehouseId: "",
                        supplierId: "",
                        quantity: 0,
                        status: "Available",
                      },
                    ])
                  }
                >
                  Add Stock Entry
                </Button>
              </div>

              {!watch("stock") || (watch("stock") as any[]).length === 0 ? (
                <div className="text-center py-6 text-muted-foreground border border-dashed rounded-lg bg-muted/20">
                  <p className="text-sm">
                    No stock entries. Click "Add Stock Entry" to get started.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {((watch("stock") as any[]) || []).map((st, idx) => (
                    <div key={idx} className="p-2 border rounded-lg space-y-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-muted-foreground">
                          Entry #{idx + 1}
                        </span>
                        {(!product || !product.stock || idx >= product.stock.length) && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              const next = [...(watch("stock") as any[])];
                              next.splice(idx, 1);
                              setValue("stock", next);
                            }}
                            className="h-7 text-xs text-destructive hover:text-destructive"
                          >
                            Remove
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {/* Warehouse */}
                        <div className="space-y-1">
                          <Label
                            htmlFor={`warehouse-${idx}`}
                            className="text-xs"
                          >
                            Warehouse *
                          </Label>
                          <Select
                            value={st.warehouseId || ""}
                            onValueChange={(value) => {
                              const next = [...(watch("stock") as any[])];
                              next[idx] = { ...next[idx], warehouseId: value };
                              setValue("stock", next);
                            }}
                          >
                            <SelectTrigger
                              id={`warehouse-${idx}`}
                              className="h-9 w-full"
                            >
                              <SelectValue placeholder="Select" />
                            </SelectTrigger>
                            <SelectContent>
                              {warehouses.map((w) => {
                                const isSelectedElseWhere = (watch("stock") as any[]).some(
                                  (s, siblingIdx) => siblingIdx !== idx && s.warehouseId === w._id.toString()
                                );
                                return (
                                  <SelectItem
                                    key={w._id}
                                    value={w._id.toString()}
                                    disabled={isSelectedElseWhere}
                                  >
                                    {w.name}
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Supplier */}
                        <div className="space-y-1">
                          <Label
                            htmlFor={`supplier-${idx}`}
                            className="text-xs"
                          >
                            Supplier
                          </Label>
                          <Select
                            value={st.supplierId || ""}
                            onValueChange={(value) => {
                              const next = [...(watch("stock") as any[])];
                              next[idx] = { ...next[idx], supplierId: value };
                              setValue("stock", next);
                            }}
                          >
                            <SelectTrigger
                              id={`supplier-${idx}`}
                              className="h-9 w-full"
                            >
                              <SelectValue placeholder="Select supplier" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">— No Supplier —</SelectItem>
                              {suppliers.map((supp) => (
                                <SelectItem
                                  key={supp._id}
                                  value={supp._id.toString()}
                                >
                                  {supp.name}
                                  {supp.supplierCode ? ` (${supp.supplierCode})` : ""}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Removed Status field */}

                        {/* Quantity Management */}
                        {st.baseQuantity !== undefined ? (
                          <>
                            <div className="space-y-1">
                              <Label className="text-xs text-muted-foreground">
                                Current Quantity
                              </Label>
                              <Input
                                type="number"
                                className="h-9 bg-muted"
                                value={st.baseQuantity ?? 0}
                                disabled
                              />
                            </div>
                            <div className="space-y-1">
                              <Label
                                htmlFor={`addQuantity-${idx}`}
                                className="text-xs"
                              >
                                Add More QTY
                              </Label>
                              <Input
                                id={`addQuantity-${idx}`}
                                type="number"
                                min="0"
                                placeholder="0"
                                className="h-9"
                                value={st.addQuantity ?? 0}
                                onChange={(e) => {
                                  const next = [...(watch("stock") as any[])];
                                  const addQty = Number(e.target.value) || 0;
                                  next[idx] = {
                                    ...next[idx],
                                    addQuantity: addQty,
                                    quantity: (next[idx].baseQuantity || 0) + addQty,
                                  };
                                  setValue("stock", next);
                                }}
                              />
                              {st.addQuantity > 0 && (
                                <p className="text-xs text-muted-foreground pt-1">
                                  Will auto-generate {st.addQuantity} new serials
                                </p>
                              )}
                            </div>
                          </>
                        ) : (
                          <div className="space-y-1">
                            <Label
                              htmlFor={`quantity-${idx}`}
                              className="text-xs"
                            >
                              Quantity *
                            </Label>
                            <Input
                              id={`quantity-${idx}`}
                              type="number"
                              min="0"
                              placeholder="0"
                              className="h-9"
                              value={st.quantity ?? 0}
                              onChange={(e) => {
                                const next = [...(watch("stock") as any[])];
                                next[idx] = {
                                  ...next[idx],
                                  quantity: Number(e.target.value) || 0,
                                };
                                setValue("stock", next);
                              }}
                            />
                            {st.quantity > 0 && (
                              <p className="text-xs text-muted-foreground pt-1">
                                {!product ? (
                                  `Will generate ${st.quantity} specific serial(s)`
                                ) : (
                                  `Will auto-generate ${st.quantity} new serials`
                                )}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="media" className="space-y-4 mt-4">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">Product Images</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setValue("images", [
                    ...((watch("images") as any[]) ?? []),
                    { url: "", alt: "", isPrimary: false },
                  ])
                }
              >
                Add Image
              </Button>
            </div>
            <div className="space-y-4">
              {((watch("images") as any[]) || []).map((img, idx) => (
                <div key={idx} className="p-4 border rounded-lg space-y-3">
                  <div className="flex items-center gap-4">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const form = new FormData();
                        form.append("file", file);
                        const res = await fetch("/api/blob/upload", {
                          method: "POST",
                          body: form,
                        });
                        if (!res.ok) return;
                        const { url } = await res.json();
                        const next = [...(watch("images") as any[])];
                        next[idx] = { ...next[idx], url };
                        setValue("images", next);
                      }}
                      className="flex-1"
                    />
                    {img.url && (
                      <img
                        src={img.url}
                        alt={img.alt || ""}
                        className="h-20 w-20 object-cover rounded border"
                      />
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      placeholder="Alt text"
                      value={img.alt || ""}
                      onChange={(e) => {
                        const next = [...(watch("images") as any[])];
                        next[idx] = { ...next[idx], alt: e.target.value };
                        setValue("images", next);
                      }}
                    />
                    <label className="flex items-center gap-2 text-sm border rounded-md px-3 py-2 cursor-pointer hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={!!img.isPrimary}
                        onChange={(e) => {
                          const next = [...(watch("images") as any[])];
                          next[idx] = {
                            ...next[idx],
                            isPrimary: e.target.checked,
                          };
                          setValue("images", next);
                        }}
                      />
                      <span>Set as Primary</span>
                    </label>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      const list = [...(watch("images") as any[])];
                      const current = list[idx];
                      if (current?.url) {
                        try {
                          await fetch("/api/blob/delete", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ url: current.url }),
                          });
                        } catch (e) { }
                      }
                      list.splice(idx, 1);
                      setValue("images", list);
                    }}
                  >
                    Remove Image
                  </Button>
                </div>
              ))}
              {(!watch("images") ||
                (watch("images") as any[]).length === 0) && (
                  <div className="text-center py-8 text-muted-foreground border rounded-lg">
                    No images added. Click "Add Image" to upload product photos.
                  </div>
                )}
            </div>
          </TabsContent>

          <TabsContent value="details" className="space-y-4 mt-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Specifications</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setValue("specifications", [
                        ...((watch("specifications") as any[]) ?? []),
                        { key: "", value: "" },
                      ])
                    }
                  >
                    Add Specification
                  </Button>
                </div>
                <div className="space-y-2">
                  {((watch("specifications") as any[]) || []).map(
                    (spec, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-3 gap-2 p-3 border rounded-md"
                      >
                        <Input
                          placeholder="Key"
                          value={spec.key || ""}
                          onChange={(e) => {
                            const next = [
                              ...(watch("specifications") as any[]),
                            ];
                            next[idx] = { ...next[idx], key: e.target.value };
                            setValue("specifications", next);
                          }}
                        />
                        <Input
                          placeholder="Value"
                          value={spec.value || ""}
                          onChange={(e) => {
                            const next = [
                              ...(watch("specifications") as any[]),
                            ];
                            next[idx] = { ...next[idx], value: e.target.value };
                            setValue("specifications", next);
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            const next = [
                              ...(watch("specifications") as any[]),
                            ];
                            next.splice(idx, 1);
                            setValue("specifications", next);
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    )
                  )}
                </div>
              </div>
              <div>
                <Label htmlFor="tags">Tags (comma separated)</Label>
                <Input
                  id="tags"
                  placeholder="e.g., drone, battery, spare"
                  defaultValue={
                    Array.isArray(watch("tags"))
                      ? (watch("tags") as string[]).join(", ")
                      : (watch("tags") as any)
                  }
                  onChange={(e) => setValue("tags", e.target.value)}
                  className="mt-2"
                />
              </div>

              <div className="space-y-2">
                <div className="flex gap-2 items-end w-full">
                  <div className="space-y-1">
                    <Label>Inclusions (Products)</Label>
                    <Select
                      value=""
                      onValueChange={(productId) => {
                        const currentInclusions =
                          (watch("inclusions") as any[]) || [];
                        const existingNames = currentInclusions.map((inc) => {
                          if (
                            inc &&
                            typeof inc === "object" &&
                            inc.productName
                          ) {
                            return inc.productName;
                          }
                          if (inc && typeof inc === "object" && inc.text) {
                            return inc.text;
                          }
                          return "";
                        });

                        const prod = products.find(
                          (p) => p._id?.toString() === productId
                        );
                        const prodName =
                          prod?.itemName ||
                          prod?.name ||
                          prod?.sku ||
                          productId ||
                          "Unnamed Product";

                        if (!existingNames.includes(prodName)) {
                          setValue("inclusions", [
                            ...currentInclusions,
                            { productName: prodName, quantity: 1 },
                          ]);
                        } else {
                          toast.info("Product already added to inclusions");
                        }
                      }}
                    >
                      <SelectTrigger className="w-[200px]">
                        <SelectValue placeholder="Select product" />
                      </SelectTrigger>
                      <SelectContent>
                        {productsLoading ? (
                          <div className="px-2 py-1.5 text-sm text-muted-foreground">
                            Loading products...
                          </div>
                        ) : (
                          (() => {
                            const currentInclusions =
                              (watch("inclusions") as any[]) || [];
                            const existingNames = currentInclusions.map(
                              (inc) => {
                                if (
                                  inc &&
                                  typeof inc === "object" &&
                                  inc.productName
                                )
                                  return inc.productName;
                                if (inc && typeof inc === "object" && inc.text)
                                  return inc.text;
                                return "";
                              }
                            );
                            const currentProductId = product?._id?.toString();
                            const availableProducts = products.filter(
                              (prod) => {
                                if (!prod || !prod._id) return false;
                                const prodId = prod._id.toString();
                                // Exclude already selected products and the current product being edited
                                return (
                                  !existingNames.includes(
                                    prod?.itemName || ""
                                  ) && prodId !== currentProductId
                                );
                              }
                            );

                            if (availableProducts.length === 0) {
                              return (
                                <div className="px-2 py-1.5 text-sm text-muted-foreground">
                                  {products.length === 0
                                    ? "No products available. Create products first."
                                    : currentProductId && products.length === 1
                                      ? "No other products available"
                                      : "All products already added"}
                                </div>
                              );
                            }

                            return availableProducts.map((prod) => (
                              <SelectItem
                                key={prod._id}
                                value={prod._id.toString()}
                              >
                                {prod.itemName || "Unnamed Product"}{" "}
                                {prod.sku ? `(${prod.sku})` : ""}
                              </SelectItem>
                            ));
                          })()
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-sm">Custom inclusion</Label>
                    <Input
                      placeholder="e.g., Custom service item"
                      value={customInclusionText}
                      onChange={(e) => setCustomInclusionText(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-sm">Qty</Label>
                    <Input
                      type="number"
                      min={1}
                      value={customInclusionQty}
                      onChange={(e) =>
                        setCustomInclusionQty(
                          Math.max(1, parseInt(e.target.value) || 1)
                        )
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-2 sm:mt-0"
                    onClick={() => {
                      const text = customInclusionText.trim();
                      if (!text) {
                        toast.info("Enter a description for the inclusion");
                        return;
                      }
                      const current = (watch("inclusions") as any[]) || [];
                      setValue("inclusions", [
                        ...current,
                        { text, quantity: customInclusionQty || 1 },
                      ]);
                      setCustomInclusionText("");
                      setCustomInclusionQty(1);
                    }}
                  >
                    Add custom
                  </Button>
                </div>

                {((watch("inclusions") as any[]) || []).length > 0 ? (
                  <div className="border rounded-md">
                    <ul className="divide-y">
                      {((watch("inclusions") as any[]) || []).map(
                        (inc, idx) => {
                          const displayName =
                            (inc &&
                              typeof inc === "object" &&
                              (inc.productName || inc.text)) ||
                            (typeof inc === "string" ? inc : "") ||
                            "Unnamed inclusion";

                          // Get quantity (default to 1 if not present)
                          const quantity =
                            typeof inc === "object" &&
                              inc.quantity !== undefined
                              ? Number(inc.quantity) || 1
                              : 1;

                          return (
                            <li
                              key={idx}
                              className="flex items-center gap-4 px-4 py-3 hover:bg-muted/50 transition-colors"
                            >
                              <span className="text-sm font-medium flex-1">
                                {displayName}
                              </span>
                              <div className="flex items-center gap-2">
                                <Label
                                  htmlFor={`inclusion-qty-${idx}`}
                                  className="text-xs text-muted-foreground whitespace-nowrap"
                                >
                                  Qty:
                                </Label>
                                <Input
                                  id={`inclusion-qty-${idx}`}
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={quantity}
                                  onChange={(e) => {
                                    const next = [
                                      ...(watch("inclusions") as any[]),
                                    ];
                                    const newQty = Math.max(
                                      1,
                                      parseInt(e.target.value) || 1
                                    );
                                    next[idx] = {
                                      productName: displayName,
                                      quantity: newQty,
                                    };
                                    setValue("inclusions", next);
                                  }}
                                  className="w-20 h-8"
                                />
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                                onClick={() => {
                                  const next = [
                                    ...(watch("inclusions") as any[]),
                                  ];
                                  next.splice(idx, 1);
                                  setValue("inclusions", next);
                                }}
                              >
                                ×
                              </Button>
                            </li>
                          );
                        }
                      )}
                    </ul>
                  </div>
                ) : (
                  <div className="text-center py-4 text-muted-foreground border rounded-md text-sm">
                    No products added. Select a product from the dropdown above.
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="seo" className="space-y-4 mt-4">
            <div className="grid grid-cols-1 gap-4">
              <div>
                <Label htmlFor="seoTitle">SEO Title</Label>
                <Input
                  id="seoTitle"
                  {...register("seoMetadata.metaTitle")}
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="seoDesc">SEO Description</Label>
                <Input
                  id="seoDesc"
                  {...register("seoMetadata.metaDescription")}
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="seoKeywords">
                  SEO Keywords (comma separated)
                </Label>
                <Input
                  id="seoKeywords"
                  defaultValue={
                    Array.isArray(watch("seoMetadata.keywords"))
                      ? (watch("seoMetadata.keywords") as string[]).join(", ")
                      : (watch("seoMetadata.keywords") as any)
                  }
                  onChange={(e) =>
                    setValue("seoMetadata.keywords", e.target.value)
                  }
                  className="mt-2"
                  placeholder="e.g., drone, quadcopter, aerial photography"
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </form>
    );
  }
);

ProductForm.displayName = "ProductForm";
