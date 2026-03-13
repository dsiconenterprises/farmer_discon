"use client";
import * as React from "react";
import { HelpCircle, Settings, FolderTree } from "lucide-react";
import { NavDocuments } from "@/components/nav-documents";
import { NavSecondary } from "@/components/nav-secondary";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { ROUTES_CONFIG, iconMap } from "@/lib/routes";

// Convert routes config to sidebar format
const convertRoutesToSidebarFormat = () => {
  return ROUTES_CONFIG.map((group) => ({
    title: group.title,
    url: group.url,
    icon: iconMap[group.icon] || FolderTree,
    isActive: group.isActive || false,
    items: group.items.map((item) => ({
      title: item.title,
      url: item.url,
      requiresAccess: item.requiresAccess,
    })),
  }));
};

const allRoutes = {
  navSecondary: [
    {
      title: "Report Issues",
      url: "mailto:realnikhileshrana@gmail.com",
      icon: HelpCircle,
    },
  ],
  documents: convertRoutesToSidebarFormat(),
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { isSignedIn, user, isLoaded } = useUser();
  const [userAccess, setUserAccess] = React.useState<string[]>([]);
  const [accessLoading, setAccessLoading] = React.useState(true);
  const [companyInfo, setCompanyInfo] = React.useState<{
    logo?: string;
    companyName?: string;
  } | null>(null);
  const [companyInfoLoading, setCompanyInfoLoading] = React.useState(true);

  React.useEffect(() => {
    if (isSignedIn && user?.emailAddresses?.[0]?.emailAddress) {
      fetchUserAccess();
      fetchCompanyInfo();
    }
  }, [isSignedIn, user]);

  const fetchCompanyInfo = async () => {
    setCompanyInfoLoading(true);
    try {
      const response = await fetch("/api/company/info");
      if (response.ok) {
        const data = await response.json();
        if (data.data) {
          setCompanyInfo({
            logo: data.data.logo,
            companyName: data.data.companyName,
          });
        }
      }
    } catch (error) {
      console.error("Failed to fetch company info:", error);
    } finally {
      setCompanyInfoLoading(false);
    }
  };

  const fetchUserAccess = async () => {
    if (!user?.emailAddresses?.[0]?.emailAddress) return;

    setAccessLoading(true);
    try {
      const response = await fetch(
        `/api/hr/access?email=${encodeURIComponent(
          user.emailAddresses[0].emailAddress
        )}`
      );
      if (response.ok) {
        const data = await response.json();
        setUserAccess(data.access?.routes || []);
      }
    } catch (error) {
      console.error("Failed to fetch user access:", error);
    } finally {
      setAccessLoading(false);
    }
  };

  if (!isSignedIn || !isLoaded) {
    return null;
  }

  const userData = {
    name: user?.firstName + " " + user?.lastName,
    email: user?.emailAddresses[0].emailAddress,
    avatar: user?.imageUrl,
  };

  // Admin email that has full access
  const ADMIN_EMAIL = "realnikhileshrana@gmail.com";
  const isAdmin =
    userData.email?.toLowerCase().trim() === ADMIN_EMAIL.toLowerCase();

  // Filter documents based on user access
  const filterDocuments = (documents: typeof allRoutes.documents) => {
    // Admin sees all routes
    if (isAdmin) {
      return documents;
    }

    return documents
      .map((doc) => {
        // Find the corresponding route group in ROUTES_CONFIG
        const routeGroup = ROUTES_CONFIG.find(
          (group) => group.title === doc.title
        );

        const filteredItems = doc.items.filter((item) => {
          // Find the item in ROUTES_CONFIG to check requiresAccess
          const routeItem = routeGroup?.items.find((ri) => ri.url === item.url);

          // If item doesn't require access, always show it
          if (!routeItem?.requiresAccess) {
            return true;
          }
          // If item requires access, check if user has it
          return userAccess.includes(item.url);
        });

        // Only include document if it has at least one accessible item
        if (filteredItems.length === 0) {
          return null;
        }

        return {
          ...doc,
          items: filteredItems,
        };
      })
      .filter((doc) => doc !== null) as typeof allRoutes.documents;
  };

  const filteredData = {
    ...allRoutes,
    documents: filterDocuments(allRoutes.documents),
  };

  // Determine logo and company name
  // If company info is present and fetched, use company logo and name
  // Otherwise, fallback to StartBiz AI logo and name
  const hasCompanyInfo = !companyInfoLoading && companyInfo !== null;
  const logo =
    hasCompanyInfo && companyInfo?.logo
      ? companyInfo.logo
      : companyInfoLoading
        ? null
        : "/logo.png";
  const companyName = hasCompanyInfo
    ? companyInfo?.companyName || "Drone Destination Limited"
    : companyInfoLoading
      ? ""
      : "Drone Destination Limited";

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:p-1.5!"
            >
              <Link href="/">
                {companyInfoLoading ? (
                  <>
                    <Skeleton className="size-5! rounded" />
                    <Skeleton className="h-4 w-24" />
                  </>
                ) : (
                  <>
                    {logo && (
                      <img
                        src={logo}
                        alt={companyName || "Company Logo"}
                        className="size-5! object-contain"
                      />
                    )}
                    <span className="text-base font-semibold">
                      {companyName}
                    </span>
                  </>
                )}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <ScrollArea className="max-h-[calc(100vh-32vh)]">
          {accessLoading ? (
            <div className="space-y-2 p-2">
              {/* Skeleton for navigation groups */}
              <div className="space-y-1">
                <Skeleton className="h-6 w-14 mb-1" />
                {/* Skeleton for menu items */}
                {Array.from({ length: 8 }).map((_, itemIndex) => (
                  <div key={itemIndex} className="flex items-center">
                    <Skeleton className="h-8 w-full" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <NavDocuments items={filteredData.documents} />
          )}
        </ScrollArea>
        <NavSecondary items={filteredData.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        {!isLoaded ? (
          <div className="p-4 space-y-3">
            <div className="flex items-center space-x-3">
              <Skeleton className="h-8 w-8 rounded-lg" />
              <div className="space-y-1 flex-1">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          </div>
        ) : (
          <NavUser user={userData} />
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
