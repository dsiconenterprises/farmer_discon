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

interface UserFormProps {
  user?: any;
  onSuccess: () => void;
}

export function UserForm({ user, onSuccess }: UserFormProps) {
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors }, setValue, watch } = useForm({
    defaultValues: user || {
      username: "",
      fullName: "",
      email: "",
      role: "Staff",
      assignedWarehouses: [],
    },
  });

  useEffect(() => {
    if (user) {
      Object.keys(user).forEach((key) => {
        if (key === "assignedWarehouses") {
          setValue(key, user[key]?.map((id: any) => id.toString()) || []);
        } else {
          setValue(key, user[key]);
        }
      });
    }
  }, [user, setValue]);

  useEffect(() => {
    fetch("/api/inventory/warehouses?limit=1000")
      .then((r) => r.json())
      .then((result) => setWarehouses(result.data || []));
  }, []);

  const onSubmit = async (data: any) => {
    setLoading(true);
    try {
      const url = user ? `/api/inventory/users/${user._id}` : "/api/inventory/users";
      const method = user ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (response.ok) {
        toast.success(user ? "User updated successfully" : "User created successfully");
        onSuccess();
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to save user");
      }
    } catch (error) {
      toast.error("Failed to save user");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="username">Username *</Label>
          <Input id="username" {...register("username", { required: true })} />
          {errors.username && (
            <p className="text-sm text-destructive">Username is required</p>
          )}
        </div>

        <div>
          <Label htmlFor="fullName">Full Name *</Label>
          <Input id="fullName" {...register("fullName", { required: true })} />
          {errors.fullName && (
            <p className="text-sm text-destructive">Full name is required</p>
          )}
        </div>

        <div>
          <Label htmlFor="email">Email *</Label>
          <Input id="email" type="email" {...register("email", { required: true })} />
          {errors.email && (
            <p className="text-sm text-destructive">Email is required</p>
          )}
        </div>

        <div>
          <Label htmlFor="role">Role</Label>
          <Select
            value={watch("role")}
            onValueChange={(value) => setValue("role", value)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Admin">Admin</SelectItem>
              <SelectItem value="Manager">Manager</SelectItem>
              <SelectItem value="Staff">Staff</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onSuccess}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? "Saving..." : user ? "Update" : "Create"}
        </Button>
      </div>
    </form>
  );
}

