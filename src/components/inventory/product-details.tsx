"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Product = {
  _id?: string;
  itemName?: string;
  sku?: string;
  description?: string;
  productType?: string;
  categoryId?: string;
  supplierIds?: string[];
  current_ownership?: string;
  price?: number;
  gstRate?: number;
  discount?: number;
  maxDiscount?: number;
  margin?: number;
  reorderValue?: number;
  isActive?: boolean;
  featured?: boolean;
  tags?: string[];
  inclusions?: Array<string | { productId: string; quantity?: number }>;
  images?: Array<{ url?: string; alt?: string; isPrimary?: boolean }>;
  specifications?: Array<{ key?: string; value?: string }>;
  stock?: Array<{
    warehouseId?: string;
    quantity?: number;
    quantityForSale?: number;
    status?: string;
  }>;
  seoMetadata?: {
    metaTitle?: string;
    metaDescription?: string;
    keywords?: string[];
  };
};

const formatValue = (value: any): string => {
  if (value === null || value === undefined || value === "") return "N/A";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return value.toString();
  if (Array.isArray(value)) return value.length > 0 ? value.join(", ") : "N/A";
  if (typeof value === "object")
    return Object.keys(value).length > 0 ? JSON.stringify(value) : "N/A";
  return value.toString();
};

export function ProductDetails({
  product,
  products = []
}: {
  product: Product;
  products?: Array<{ _id: string; itemName?: string; sku?: string }>;
}) {
  if (!product) return null;

  // Calculate derived values
  const priceWithMargin =
    product.price && product.margin
      ? product.price * (1 + product.margin / 100)
      : null;
  const priceWithGst =
    product.price && product.gstRate
      ? product.price * (1 + product.gstRate / 100)
      : null;
  const finalPrice =
    priceWithMargin && product.gstRate
      ? priceWithMargin * (1 + product.gstRate / 100)
      : null;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent>
          {product.images && product.images.length > 0 ? (
            <Carousel className="w-full">
              <CarouselContent>
                {product.images.map((img, i) => (
                  <CarouselItem key={i}>
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={img.alt || `Product image ${i + 1}`}
                        className="w-full max-h-[250px] object-contain rounded-md"
                      />
                      {img.isPrimary && (
                        <span className="absolute top-2 left-2 text-[10px] bg-primary text-primary-foreground px-1.5 py-0.5 rounded">
                          Primary
                        </span>
                      )}
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              {product.images.length > 1 && (
                <>
                  <CarouselPrevious className="left-2" />
                  <CarouselNext className="right-2" />
                </>
              )}
            </Carousel>
          ) : (
            <div className="text-sm text-muted-foreground">N/A</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>{formatValue(product.itemName)}</span>
            <span className="text-xs text-muted-foreground">
              SKU: {formatValue(product.sku)}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Description */}
          {product.description && (
            <div>
              <div className="text-xs text-muted-foreground mb-1">
                Description
              </div>
              <div className="text-sm">{product.description}</div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-muted-foreground">Product Type</div>
              <div className="font-medium">
                {formatValue(product.productType)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Category ID</div>
              <div className="font-medium">
                {formatValue(product.categoryId)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                Current Ownership
              </div>
              <div className="font-medium">
                {formatValue(product.current_ownership)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Base Price</div>
              <div className="font-medium">
                ₹{product.price ? product.price.toFixed(2) : "N/A"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">GST Rate</div>
              <div className="font-medium">
                {product.gstRate ? `${product.gstRate}%` : "N/A"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                Price (incl. GST)
              </div>
              <div className="font-medium">
                {priceWithGst ? `₹${priceWithGst.toFixed(2)}` : "N/A"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Max Discount</div>
              <div className="font-medium">
                {product.maxDiscount ? `${product.maxDiscount}%` : "N/A"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Discount</div>
              <div className="font-medium">
                {product.discount ? `${product.discount}%` : "N/A"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Margin</div>
              <div className="font-medium">
                {product.margin ? `${product.margin}%` : "N/A"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                Price with Margin
              </div>
              <div className="font-medium">
                {priceWithMargin ? `₹${priceWithMargin.toFixed(2)}` : "N/A"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                Final Price (Margin + GST)
              </div>
              <div className="font-medium">
                {finalPrice ? `₹${finalPrice.toFixed(2)}` : "N/A"}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Reorder Value</div>
              <div className="font-medium">
                {formatValue(product.reorderValue)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Supplier IDs</div>
              <div className="font-medium">
                {formatValue(product.supplierIds)}
              </div>
            </div>
            <div className="col-span-2 flex gap-2 mt-2">
              <div>
                <div className="text-xs text-muted-foreground mb-1">Status</div>
                {product.isActive !== undefined ? (
                  <Badge variant={product.isActive ? "default" : "secondary"}>
                    {product.isActive ? "Active" : "Inactive"}
                  </Badge>
                ) : (
                  <span className="text-sm">N/A</span>
                )}
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">
                  Featured
                </div>
                {product.featured !== undefined ? (
                  <Badge variant={product.featured ? "default" : "secondary"}>
                    {product.featured ? "Yes" : "No"}
                  </Badge>
                ) : (
                  <span className="text-sm">N/A</span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Specifications</CardTitle>
        </CardHeader>
        <CardContent>
          {product.specifications && product.specifications.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {product.specifications.map((s, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-2 border rounded-md px-3 py-2"
                >
                  <span className="text-sm text-muted-foreground">
                    {formatValue(s.key)}
                  </span>
                  <span className="text-sm font-medium">
                    {formatValue(s.value)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">N/A</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tags</CardTitle>
        </CardHeader>
        <CardContent>
          {product.tags && product.tags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {product.tags.map((t, i) => (
                <Badge key={i} variant="outline">
                  {t}
                </Badge>
              ))}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">N/A</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Inclusions</CardTitle>
        </CardHeader>
        <CardContent>
          {product.inclusions && product.inclusions.length > 0 ? (
            <div className="space-y-2">
              {product.inclusions.map((inc, i) => {
                // Handle both old format (string) and new format (object with productId and quantity)
                if (typeof inc === "string") {
                  return (
                    <Badge key={i} variant="secondary">
                      {inc}
                    </Badge>
                  );
                } else if (inc && typeof inc === "object" && inc.productId) {
                  const quantity = inc.quantity || 1;
                  // Try to find the product name from the products list
                  const includedProduct = products.find(
                    (p) => p._id.toString() === inc.productId.toString()
                  );
                  const displayName = includedProduct
                    ? `${includedProduct.itemName || "Unknown Product"}${includedProduct.sku ? ` (${includedProduct.sku})` : ""}`
                    : `Product ID: ${inc.productId}`;

                  return (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <Badge variant="secondary">
                        {displayName}
                        {quantity > 1 && ` × ${quantity}`}
                      </Badge>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">N/A</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stock Information</CardTitle>
        </CardHeader>
        <CardContent>
          {product.stock && product.stock.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Warehouse</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">For Sale</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {product.stock.map((s, i) => (
                  <TableRow key={i}>
                    <TableCell>{formatValue(s.warehouseId)}</TableCell>
                    <TableCell className="text-right">
                      {formatValue(s.quantity)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatValue(s.quantityForSale)}
                    </TableCell>
                    <TableCell>{formatValue(s.status)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-sm text-muted-foreground">N/A</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>SEO Metadata</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div>
            <div className="text-xs text-muted-foreground">Meta Title</div>
            <div className="text-sm font-medium">
              {formatValue(product.seoMetadata?.metaTitle)}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">
              Meta Description
            </div>
            <div className="text-sm font-medium line-clamp-3">
              {formatValue(product.seoMetadata?.metaDescription)}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Keywords</div>
            {product.seoMetadata?.keywords &&
              product.seoMetadata.keywords.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {product.seoMetadata.keywords.map((k, i) => (
                  <Badge key={i} variant="outline">
                    {k}
                  </Badge>
                ))}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">N/A</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
