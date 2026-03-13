"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export interface SupplierFormRef {
  submit: () => void;
}

interface SupplierFormProps {
  supplier?: any;
  onSuccess: () => void;
  onLoadingChange?: (loading: boolean) => void;
}

export const SupplierForm = React.forwardRef<SupplierFormRef, SupplierFormProps>(
  ({ supplier, onSuccess, onLoadingChange }, ref) => {
    const [loading, setLoading] = useState(false);
    const { register, handleSubmit, formState: { errors }, setValue } = useForm({
      defaultValues: supplier || {
        name: "",
        contactName: "",
        phone: "",
        email: "",
        supplierCode: "",
        supplierType: "",
        address: {
          street: "",
          city: "",
          state: "",
          zipcode: "",
          country: "",
        },
      },
    });

    useEffect(() => {
      if (supplier) {
        Object.keys(supplier).forEach((key) => {
          setValue(key, supplier[key]);
        });
      }
    }, [supplier, setValue]);

    React.useImperativeHandle(ref, () => ({
      submit: () => {
        handleSubmit(onSubmit)();
      },
    }));

    const onSubmit = async (data: any) => {
      setLoading(true);
      onLoadingChange?.(true);
      try {
        const url = supplier ? `/api/inventory/suppliers/${supplier._id}` : "/api/inventory/suppliers";
        const method = supplier ? "PUT" : "POST";

        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (response.ok) {
          toast.success(supplier ? "Supplier updated successfully" : "Supplier created successfully");
          onSuccess();
        } else {
          const error = await response.json();
          toast.error(error.error || "Failed to save supplier");
        }
      } catch (error) {
        toast.error("Failed to save supplier");
      } finally {
        setLoading(false);
        onLoadingChange?.(false);
      }
    };

    return (
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4">
          <div>
            <Label htmlFor="name">Name *</Label>
            <Input id="name" {...register("name", { required: true })} />
            {errors.name && (
              <p className="text-sm text-destructive">Name is required</p>
            )}
          </div>

          <div>
            <Label htmlFor="contactName">Contact Name</Label>
            <Input id="contactName" {...register("contactName")} />
          </div>

          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" {...register("phone")} />
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register("email")} />
          </div>

          <div>
            <Label htmlFor="supplierCode">Supplier Code</Label>
            <Input id="supplierCode" {...register("supplierCode")} />
          </div>

          <div>
            <Label htmlFor="supplierType">Type</Label>
            <Input id="supplierType" {...register("supplierType")} />
          </div>
        </div>
      </form>
    );
  }
);

SupplierForm.displayName = "SupplierForm";
