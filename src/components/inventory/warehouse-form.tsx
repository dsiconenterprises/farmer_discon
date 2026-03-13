"use client";
import * as React from "react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export interface WarehouseFormRef {
  submit: () => void;
}

interface WarehouseFormProps {
  warehouse?: any;
  onSuccess: () => void;
  onLoadingChange?: (loading: boolean) => void;
}

export const WarehouseForm = React.forwardRef<WarehouseFormRef, WarehouseFormProps>(
  ({ warehouse, onSuccess, onLoadingChange }, ref) => {
    const [loading, setLoading] = useState(false);
    const { register, handleSubmit, formState: { errors }, setValue } = useForm({
      defaultValues: warehouse || {
        name: "",
        location: {
          address: "",
          city: "",
          state: "",
          zipcode: "",
          country: "",
        },
        contact: {
          name: "",
          phone: "",
          email: "",
        },
      },
    });

    useEffect(() => {
      if (warehouse) {
        Object.keys(warehouse).forEach((key) => {
          setValue(key, warehouse[key]);
        });
      }
    }, [warehouse, setValue]);

    React.useImperativeHandle(ref, () => ({
      submit: () => {
        handleSubmit(onSubmit)();
      },
    }));

    const onSubmit = async (data: any) => {
      setLoading(true);
      onLoadingChange?.(true);
      try {
        const url = warehouse ? `/api/inventory/warehouses/${warehouse._id}` : "/api/inventory/warehouses";
        const method = warehouse ? "PUT" : "POST";

        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (response.ok) {
          toast.success(warehouse ? "Warehouse updated successfully" : "Warehouse created successfully");
          onSuccess();
        } else {
          const error = await response.json();
          toast.error(error.error || "Failed to save warehouse");
        }
      } catch (error) {
        toast.error("Failed to save warehouse");
      } finally {
        setLoading(false);
        onLoadingChange?.(false);
      }
    };

    return (
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="name">Name *</Label>
          <Input id="name" {...register("name", { required: true })} />
          {errors.name && (
            <p className="text-sm text-destructive">Name is required</p>
          )}
        </div>

        <div className="space-y-2">
          <Label>Location</Label>
          <div className="grid grid-cols-1 gap-4">
            <Input placeholder="Address" {...register("location.address")} />
            <Input placeholder="City" {...register("location.city")} />
            <Input placeholder="State" {...register("location.state")} />
            <Input placeholder="Zipcode" {...register("location.zipcode")} />
            <Input placeholder="Country" {...register("location.country")} />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Contact</Label>
          <div className="grid grid-cols-1 gap-4">
            <Input placeholder="Contact Name" {...register("contact.name")} />
            <Input placeholder="Phone" {...register("contact.phone")} />
            <Input placeholder="Email" type="email" {...register("contact.email")} />
          </div>
        </div>
      </form>
    );
  });

WarehouseForm.displayName = "WarehouseForm";

