"use client";
import ProductsPage from "@/components/inventory/products-main";
import { LayoutWrapper } from "@/components/layout-wrapper";

export default function Page() {
  return (
    <LayoutWrapper title="Manage Products">
      <ProductsPage />
    </LayoutWrapper>
  );
}
