"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

interface PurchaseOrderFormProps {
  order?: any;
  onSuccess: () => void;
}

export function PurchaseOrderForm({
  order,
  onSuccess,
}: PurchaseOrderFormProps) {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm({
    defaultValues: order || {
      orderNumber: "",
      supplierId: "",
      orderDate: new Date().toISOString().split("T")[0],
      expectedDeliveryDate: "",
      status: "Pending",
      items: [],
      totalAmount: 0,
      createdBy: "",
    },
  });

  useEffect(() => {
    if (order) {
      Object.keys(order).forEach((key) => {
        if (key === "orderDate" || key === "expectedDeliveryDate") {
          const date = new Date(order[key]);
          setValue(key, date.toISOString().split("T")[0]);
        } else if (key === "supplierId") {
          setValue(key, order[key]?.toString() || "");
        } else {
          setValue(key, order[key]);
        }
      });
    }
  }, [order, setValue]);

  useEffect(() => {
    Promise.all([
      fetch("/api/inventory/suppliers?limit=1000").then((r) => r.json()),
      fetch("/api/inventory/products?limit=1000").then((r) => r.json()),
    ]).then(([supps, prods]) => {
      setSuppliers(supps.data || []);
      setProducts(prods.data || []);
    });
  }, []);

  const onSubmit = async (data: any) => {
    setLoading(true);
    try {
      const url = order
        ? `/api/inventory/purchase-orders/${order._id}`
        : "/api/inventory/purchase-orders";
      const method = order ? "PUT" : "POST";

      // Generate order number if not provided
      if (!data.orderNumber) {
        data.orderNumber = `PO-${Date.now()}`;
      }

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (response.ok) {
        toast.success(
          order
            ? "Purchase order updated successfully"
            : "Purchase order created successfully"
        );
        onSuccess();
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to save purchase order");
      }
    } catch (error) {
      toast.error("Failed to save purchase order");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="orderNumber">Order Number</Label>
          <Input id="orderNumber" {...register("orderNumber")} />
        </div>

        <div>
          <Label htmlFor="supplierId">Supplier *</Label>
          <Select
            value={watch("supplierId")}
            onValueChange={(value) => setValue("supplierId", value)}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select supplier" />
            </SelectTrigger>
            <SelectContent>
              {suppliers.map((supp) => (
                <SelectItem key={supp._id} value={supp._id.toString()}>
                  {supp.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="orderDate">Order Date</Label>
          <Input id="orderDate" type="date" {...register("orderDate")} />
        </div>

        <div>
          <Label htmlFor="expectedDeliveryDate">Expected Delivery Date</Label>
          <Input
            id="expectedDeliveryDate"
            type="date"
            {...register("expectedDeliveryDate")}
          />
        </div>

        <div>
          <Label htmlFor="status">Status</Label>
          <Select
            value={watch("status")}
            onValueChange={(value) => setValue("status", value)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Pending">Pending</SelectItem>
              <SelectItem value="Received">Received</SelectItem>
              <SelectItem value="Cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="totalAmount">Total Amount</Label>
          <Input
            id="totalAmount"
            type="number"
            step="0.01"
            {...register("totalAmount", { valueAsNumber: true })}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onSuccess}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? "Saving..." : order ? "Update" : "Create"}
        </Button>
      </div>
    </form>
  );
}
