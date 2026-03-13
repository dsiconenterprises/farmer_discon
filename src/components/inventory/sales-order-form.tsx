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

interface SalesOrderFormProps {
  order?: any;
  onSuccess: () => void;
}

export function SalesOrderForm({ order, onSuccess }: SalesOrderFormProps) {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors }, setValue, watch } = useForm({
    defaultValues: order || {
      orderNumber: "",
      customerId: "",
      orderDate: new Date().toISOString().split("T")[0],
      status: "Pending",
      totalAmount: 0,
      createdBy: "",
    },
  });

  useEffect(() => {
    if (order) {
      Object.keys(order).forEach((key) => {
        if (key === "orderDate") {
          const date = new Date(order[key]);
          setValue(key, date.toISOString().split("T")[0]);
        } else {
          setValue(key, order[key]);
        }
      });
    }
  }, [order, setValue]);

  useEffect(() => {
    fetch("/api/inventory/products?limit=1000")
      .then((r) => r.json())
      .then((result) => setProducts(result.data || []));
  }, []);

  const onSubmit = async (data: any) => {
    setLoading(true);
    try {
      const url = order ? `/api/inventory/sales-orders/${order._id}` : "/api/inventory/sales-orders";
      const method = order ? "PUT" : "POST";

      if (!data.orderNumber) {
        data.orderNumber = `SO-${Date.now()}`;
      }

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (response.ok) {
        toast.success(order ? "Sales order updated successfully" : "Sales order created successfully");
        onSuccess();
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to save sales order");
      }
    } catch (error) {
      toast.error("Failed to save sales order");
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
          <Label htmlFor="orderDate">Order Date</Label>
          <Input id="orderDate" type="date" {...register("orderDate")} />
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
              <SelectItem value="Shipped">Shipped</SelectItem>
              <SelectItem value="Completed">Completed</SelectItem>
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


