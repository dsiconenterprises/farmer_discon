import {
  CreditCard,
  Users,
  Building2,
  PackageOpen,
  Presentation,
  ClipboardTypeIcon,
  FileInput,
  type LucideIcon,
} from "lucide-react";

// Single source of truth for all routes
export const ROUTES_CONFIG = [
  {
    title: "Company",
    url: "#",
    icon: "Building2",
    isActive: false,
    items: [
      {
        title: "Info",
        url: "/info",
        requiresAccess: true,
      },
    ],
  },
  {
    title: "Farmers",
    url: "#",
    icon: "Building2",
    isActive: false,
    items: [
      {
        title: "Manage Farmers",
        url: "/farmer/registration",
        requiresAccess: true,
      },
      {
        title: "Manage Subsidy",
        url: "/farmer/subsidy",
        requiresAccess: true,
      },
    ],
  },
  {
    title: "Human Resource Suite",
    url: "#",
    icon: "Users",
    isActive: false,
    items: [
      {
        title: "Manage Employees",
        url: "/hr/employees",
        requiresAccess: true,
      },
      {
        title: "Manage Attendance",
        url: "/hr/attendance",
        requiresAccess: true, // Free route
      },
    ],
  },
  {
    title: "Inventory Suite",
    url: "#",
    icon: "PackageOpen",
    isActive: false,
    items: [
      {
        title: "Dashboard",
        url: "/inventory/dashboard",
        requiresAccess: false,
      },
      {
        title: "Manage Products",
        url: "/inventory/products",
        requiresAccess: true,
      },
      {
        title: "Manage Product Serials",
        url: "/inventory/product-serials",
        requiresAccess: true,
      },
      {
        title: "Point of Sale",
        url: "/inventory/pos",
        requiresAccess: true,
      },
      {
        title: "Point of Sale (Pilot)",
        url: "/inventory/pos-user",
        requiresAccess: true,
      },
      {
        title: "Quotations",
        url: "/inventory/quotation",
        requiresAccess: true,
      },
      {
        title: "Sale Transactions",
        url: "/inventory/sales-transactions",
        requiresAccess: true,
      },
      {
        title: "Manage Categories",
        url: "/inventory/categories",
        requiresAccess: true,
      },
      {
        title: "Manage Suppliers",
        url: "/inventory/suppliers",
        requiresAccess: true,
      },
      {
        title: "Manage Warehouses",
        url: "/inventory/warehouses",
        requiresAccess: true,
      },
      {
        title: "Manage Ownerships",
        url: "/inventory/ownerships",
        requiresAccess: true,
      },
    ],
  },
] as const;

// Extract protected routes (requiresAccess: true)
export function getAvailableRoutes(): readonly string[] {
  return ROUTES_CONFIG.flatMap((group) =>
    group.items
      .filter((item) => item.requiresAccess === true)
      .map((item) => item.url)
  ) as readonly string[];
}

// Extract free routes (requiresAccess: false)
export function getFreeRoutes(): readonly string[] {
  return ROUTES_CONFIG.flatMap((group) =>
    group.items
      .filter((item) => item.requiresAccess === false)
      .map((item) => item.url)
  ) as readonly string[];
}

// Get routes for access management (with labels)
export function getRoutesForAccessManagement(): Array<{
  value: string;
  label: string;
}> {
  return ROUTES_CONFIG.flatMap((group) =>
    group.items
      .filter((item) => item.requiresAccess === true)
      .map((item) => ({
        value: item.url,
        label: `${group.title} - ${item.title}`,
      }))
  );
}

// Icon mapping for route groups
export const iconMap: Record<string, LucideIcon> = {
  CreditCard,
  Users,
  Building2,
  PackageOpen,
  Presentation,
  ClipboardTypeIcon,
  FileInput,
};