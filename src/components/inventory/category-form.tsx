"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";

export interface CategoryFormRef {
  submit: () => void;
}

interface CategoryFormProps {
  category?: any;
  onSuccess: () => void;
  onLoadingChange?: (loading: boolean) => void;
}

export const CategoryForm = React.forwardRef<CategoryFormRef, CategoryFormProps>(
  ({ category, onSuccess, onLoadingChange }, ref) => {
    const [categories, setCategories] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const {
      register,
      handleSubmit,
      formState: { errors },
      setValue,
      watch,
    } = useForm({
      defaultValues: category || {
        name: "",
        description: "",
        subcategories: [],
        isActive: true,
      },
    });

    useEffect(() => {
      if (category) {
        Object.keys(category).forEach((key) => {
          setValue(key, category[key]);
        });
      }
    }, [category, setValue]);

    React.useImperativeHandle(ref, () => ({
      submit: () => {
        handleSubmit(onSubmit)();
      },
    }));

    const onSubmit = async (data: any) => {
      setLoading(true);
      onLoadingChange?.(true);
      try {
        const url = category
          ? `/api/inventory/categories/${category._id}`
          : "/api/inventory/categories";
        const method = category ? "PUT" : "POST";



        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (response.ok) {
          toast.success(
            category
              ? "Category updated successfully"
              : "Category created successfully"
          );
          onSuccess();
        } else {
          const error = await response.json();
          toast.error(error.error || "Failed to save category");
        }
      } catch (error) {
        toast.error("Failed to save category");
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
            <Label htmlFor="description">Description</Label>
            <Input id="description" {...register("description")} />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Subcategories</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const current = watch("subcategories") || [];
                  setValue("subcategories", [...current, ""]);
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Subcategory
              </Button>
            </div>
            {((watch("subcategories") as string[]) || []).map((sub, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  value={sub}
                  onChange={(e) => {
                    const newSubs = [...(watch("subcategories") as string[])];
                    newSubs[index] = e.target.value;
                    setValue("subcategories", newSubs);
                  }}
                  placeholder="Subcategory name"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    const newSubs = [...(watch("subcategories") as string[])];
                    newSubs.splice(index, 1);
                    setValue("subcategories", newSubs);
                  }}
                  className="text-destructive h-9 w-9"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Switch
              id="isActive"
              checked={watch("isActive")}
              onCheckedChange={(checked) => setValue("isActive", checked)}
            />
            <Label htmlFor="isActive">Active</Label>
          </div>
        </div>
      </form>
    );
  }
);

CategoryForm.displayName = "CategoryForm";
