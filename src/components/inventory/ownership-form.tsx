"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

export interface OwnershipFormRef {
  submit: () => void;
}

interface OwnershipFormProps {
  ownership?: any;
  onSuccess: () => void;
  onLoadingChange?: (loading: boolean) => void;
}

export const OwnershipForm = React.forwardRef<OwnershipFormRef, OwnershipFormProps>(
  ({ ownership, onSuccess, onLoadingChange }, ref) => {
    const [loading, setLoading] = useState(false);
    const { register, handleSubmit, formState: { errors }, setValue, watch } = useForm({
      defaultValues: ownership || {
        ownershipName: "",
        managedBy: "",
        isActive: true,
      },
    });

    useEffect(() => {
      if (ownership) {
        Object.keys(ownership).forEach((key) => {
          setValue(key, ownership[key]);
        });
      }
    }, [ownership, setValue]);

    React.useImperativeHandle(ref, () => ({
      submit: () => {
        handleSubmit(onSubmit)();
      },
    }));

    const onSubmit = async (data: any) => {
      setLoading(true);
      onLoadingChange?.(true);
      try {
        const url = ownership
          ? `/api/inventory/ownerships/${ownership._id}`
          : "/api/inventory/ownerships";
        const method = ownership ? "PUT" : "POST";

        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (response.ok) {
          toast.success(
            ownership
              ? "Ownership updated successfully"
              : "Ownership created successfully"
          );
          onSuccess();
        } else {
          const error = await response.json();
          toast.error(error.error || "Failed to save ownership");
        }
      } catch (error) {
        toast.error("Failed to save ownership");
      } finally {
        setLoading(false);
        onLoadingChange?.(false);
      }
    };

    return (
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4">
          <div>
            <Label htmlFor="ownershipName">Ownership Name *</Label>
            <Input
              id="ownershipName"
              {...register("ownershipName", { required: true })}
            />
            {errors.ownershipName && (
              <p className="text-sm text-destructive">
                Ownership name is required
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="managedBy">Managed By *</Label>
            <Input
              id="managedBy"
              {...register("managedBy", { required: true })}
            />
            {errors.managedBy && (
              <p className="text-sm text-destructive">
                Managed by is required
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Switch
            id="isActive"
            checked={!!watch("isActive")}
            onCheckedChange={(val) => setValue("isActive", val)}
          />
          <Label htmlFor="isActive">Active</Label>
        </div>
      </form>
    );
  }
);

OwnershipForm.displayName = "OwnershipForm";
