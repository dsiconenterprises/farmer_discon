"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Upload, Save, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";

interface CompanyInfo {
  _id?: string;
  logo?: string;
  companyName?: string;
  about?: string;
  cinNumber?: string;
  gstNumber?: string;
  address?: string;
  website?: string;
  phoneNumber?: string;
  accountEmail?: string;
  accountAppPassword?: string;
  hrEmail?: string;
  hrPassword?: string;
  bankDetails?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    ifscCode?: string;
    branch?: string;
  };
  createdAt?: Date;
  updatedAt?: Date;
}

export default function CompanyInfoPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [existingLogoUrl, setExistingLogoUrl] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset,
  } = useForm<CompanyInfo>({
    defaultValues: {
      companyName: "",
      about: "",
      cinNumber: "",
      gstNumber: "",
      address: "",
      website: "",
      phoneNumber: "",
      accountEmail: "",
      accountAppPassword: "",
      hrEmail: "",
      hrPassword: "",
      bankDetails: {
        bankName: "",
        accountName: "",
        accountNumber: "",
        ifscCode: "",
        branch: "",
      },
    },
  });

  useEffect(() => {
    fetchCompanyInfo();
  }, []);

  const fetchCompanyInfo = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/company/info");
      if (!response.ok) {
        throw new Error("Failed to fetch company info");
      }
      const data = await response.json();
      if (data.data) {
        // Ensure bankDetails structure exists
        const formData = {
          ...data.data,
          bankDetails: data.data.bankDetails || {
            bankName: "",
            accountName: "",
            accountNumber: "",
            ifscCode: "",
            branch: "",
          },
        };
        reset(formData);
        if (formData.logo) {
          setLogoPreview(formData.logo);
          setExistingLogoUrl(formData.logo);
        } else {
          setExistingLogoUrl(null);
        }
      }
    } catch (error) {
      console.error("Error fetching company info:", error);
      toast.error("Failed to load company information");
    } finally {
      setLoading(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size should be less than 5MB");
      return;
    }

    setLogoFile(file);

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const deleteOldLogo = async (url: string): Promise<void> => {
    try {
      const response = await fetch("/api/blob/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        console.warn("Failed to delete old logo, continuing anyway");
      }
    } catch (error) {
      console.error("Error deleting old logo:", error);
      // Don't throw - we can continue even if deletion fails
    }
  };

  const uploadLogo = async (): Promise<string | null> => {
    if (!logoFile) return null;

    try {
      // Delete old logo from Vercel Blob if it exists (before uploading new one)
      // Only delete if it's a Vercel Blob URL (starts with https://)
      if (existingLogoUrl && existingLogoUrl.startsWith("https://")) {
        await deleteOldLogo(existingLogoUrl);
      }

      const form = new FormData();
      form.append("file", logoFile);

      const res = await fetch("/api/blob/upload", {
        method: "POST",
        body: form,
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        console.error("Upload failed:", errorData);
        toast.error(errorData.error || "Failed to upload logo");
        return null;
      }

      const { url } = await res.json();
      // url is a string (e.g., "https://...") - will be stored as string in DB
      return url;
    } catch (error) {
      console.error("Error uploading logo:", error);
      toast.error("Failed to upload logo");
      return null;
    }
  };

  const onSubmit = async (data: CompanyInfo) => {
    setSaving(true);
    const toastId = toast.loading("Saving company information...");
    
    try {
      // Upload logo if a new file was selected
      let logoUrl = logoPreview;
      if (logoFile) {
        toast.loading("Uploading logo...", { id: toastId });
        logoUrl = await uploadLogo();
        if (!logoUrl) {
          toast.error("Failed to upload logo. Please try again.", { id: toastId });
          setSaving(false);
          return;
        }
      }

      toast.loading("Saving company information...", { id: toastId });

      const updateData = {
        ...data,
        // logoUrl is a string (URL from Vercel Blob) - stored as string in MongoDB
        logo: logoUrl || undefined,
      };

      const response = await fetch("/api/company/info", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to update company info");
      }

      toast.success("Company information updated successfully!", { id: toastId });
      setLogoFile(null);
      // Update existingLogoUrl to the new logo URL
      if (logoUrl) {
        setExistingLogoUrl(logoUrl);
      }
      await fetchCompanyInfo();
    } catch (error) {
      console.error("Error updating company info:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to update company information";
      toast.error(errorMessage, { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        <AppSidebar variant="inset" />
        <SidebarInset>
          <div className="flex items-center justify-center h-full">
            <p className="text-muted-foreground">Loading...</p>
          </div>
        </SidebarInset>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4"
            />
            <h1 className="text-base font-medium">Company Information</h1>

            <div className="flex justify-end items-end ml-auto">
              <Button type="submit" form="company-info-form" disabled={saving} className="gap-2">
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </div>
        </header>
        <div className="flex-1 overflow-auto">
          <form id="company-info-form" onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-6 p-4 lg:p-6">
              {/* Logo Upload */}
              <div>
                <div className="mt-2 flex items-center gap-4">
                  {logoPreview && (
                    <div className="relative">
                      <img
                        src={logoPreview}
                        alt="Company logo"
                        className="h-20 w-20 object-contain rounded-md border p-2"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute top-0 right-0 h-6 w-6 p-0 rounded-full"
                        onClick={async () => {
                          // Delete logo from Vercel Blob if it exists
                          if (
                            existingLogoUrl &&
                            existingLogoUrl.startsWith("https://")
                          ) {
                            await deleteOldLogo(existingLogoUrl);
                          }
                          setLogoPreview(null);
                          setLogoFile(null);
                          setExistingLogoUrl(null);
                          setValue("logo", undefined);
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}

                  <div>
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                      id="logo-upload"
                    />
                    <Label htmlFor="logo-upload">
                      <Button
                        type="button"
                        variant="outline"
                        className="gap-2"
                        asChild
                      >
                        <span>
                          <Upload className="h-4 w-4" />
                          {logoPreview ? "Change Logo" : "Upload Logo"}
                        </span>
                      </Button>
                    </Label>
                    <p className="text-xs text-muted-foreground mt-1">
                      Recommended: PNG or JPG, max 5MB
                    </p>
                  </div>
                </div>
              </div>

              {/* Company Name */}
              <div>
                <Label htmlFor="companyName">
                  Company Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="companyName"
                  {...register("companyName", {
                    required: "Company name is required",
                  })}
                  className="mt-2"
                  placeholder="Enter company name"
                />
                {errors.companyName && (
                  <p className="text-sm text-destructive mt-1">
                    {errors.companyName.message}
                  </p>
                )}
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                {/* CIN Number */}
                <div>
                  <Label htmlFor="cinNumber">CIN Number</Label>
                  <Input
                    id="cinNumber"
                    {...register("cinNumber")}
                    className="mt-2"
                    placeholder="Enter CIN number"
                  />
                </div>

                {/* GST Number */}
                <div>
                  <Label htmlFor="gstNumber">GST Number</Label>
                  <Input
                    id="gstNumber"
                    {...register("gstNumber")}
                    className="mt-2"
                    placeholder="Enter GST number"
                  />
                </div>

                {/* Website */}
                <div>
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    type="url"
                    {...register("website")}
                    className="mt-2"
                    placeholder="https://example.com"
                  />
                </div>

                {/* Phone Number */}
                <div>
                  <Label htmlFor="phoneNumber">Phone Number</Label>
                  <Input
                    id="phoneNumber"
                    type="tel"
                    {...register("phoneNumber")}
                    className="mt-2"
                    placeholder="Enter phone number"
                  />
                </div>

                {/* Address */}
                <div>
                  <Label htmlFor="address">Address</Label>
                  <Textarea
                    id="address"
                    {...register("address")}
                    className="mt-2"
                    placeholder="Enter company address"
                    rows={3}
                  />
                </div>

                {/* About */}
                <div>
                  <Label htmlFor="about">About</Label>
                  <Textarea
                    id="about"
                    {...register("about")}
                    className="mt-2"
                    placeholder="Enter company description"
                    rows={5}
                  />
                </div>
              </div>

              <Separator />

              <div>
                <Label className="text-base font-semibold mb-4 block">
                  Account Email & App Password
                </Label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="accountEmail">Account Email</Label>
                    <Input
                      id="accountEmail"
                      type="email"
                      {...register("accountEmail")}
                      className="mt-2"
                      placeholder="Enter account email"
                    />
                  </div>
                  <div>
                    <Label htmlFor="accountAppPassword">App Password</Label>
                    <Input
                      id="accountAppPassword"
                      type="password"
                      {...register("accountAppPassword")}
                      className="mt-2"
                      placeholder="Enter app password"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      App-specific password for email accounts
                    </p>
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <Label className="text-base font-semibold mb-4 block">
                  HR Email & Password
                </Label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="hrEmail">HR Email</Label>
                    <Input
                      id="hrEmail"
                      type="email"
                      {...register("hrEmail")}
                      className="mt-2"
                      placeholder="Enter HR email"
                    />
                  </div>
                  <div>
                    <Label htmlFor="hrPassword">HR Password</Label>
                    <Input
                      id="hrPassword"
                      type="password"
                      {...register("hrPassword")}
                      className="mt-2"
                      placeholder="Enter HR password"
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <Label className="text-base font-semibold mb-4 block">
                Bank Details
              </Label>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="bankName">Bank Name</Label>
                  <Input
                    id="bankName"
                    {...register("bankDetails.bankName")}
                    className="mt-2"
                    placeholder="Enter bank name"
                  />
                </div>
                <div>
                  <Label htmlFor="accountName">Account Name</Label>
                  <Input
                    id="accountName"
                    {...register("bankDetails.accountName")}
                    className="mt-2"
                    placeholder="Enter account holder name"
                  />
                </div>
                <div>
                  <Label htmlFor="accountNumber">Account Number</Label>
                  <Input
                    id="accountNumber"
                    {...register("bankDetails.accountNumber")}
                    className="mt-2"
                    placeholder="Enter account number"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="ifscCode">IFSC Code</Label>
                    <Input
                      id="ifscCode"
                      {...register("bankDetails.ifscCode")}
                      className="mt-2"
                      placeholder="Enter IFSC code"
                    />
                  </div>
                  <div>
                    <Label htmlFor="branch">Branch</Label>
                    <Input
                      id="branch"
                      {...register("bankDetails.branch")}
                      className="mt-2"
                      placeholder="Enter branch name"
                    />
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
