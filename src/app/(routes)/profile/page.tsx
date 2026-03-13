"use client";
import * as React from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AppSidebar } from "@/components/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Loader2, LogOut } from "lucide-react";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";

type Employee = Record<string, any>;

export default function SettingsPage() {
  const { isSignedIn, isLoaded, user } = useUser();
  const { signOut } = useClerk();
  const [employee, setEmployee] = React.useState<Employee | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const fetchEmployee = async () => {
      if (!user?.primaryEmailAddress?.emailAddress) return;
      try {
        setLoading(true);
        const email = encodeURIComponent(user.primaryEmailAddress.emailAddress);
        const res = await fetch(`/api/hr/employees?email=${email}`);
        const data = await res.json();
        setEmployee(data.employee || null);
      } catch {
        setEmployee(null);
      } finally {
        setLoading(false);
      }
    };
    if (isLoaded && isSignedIn) {
      fetchEmployee();
    }
  }, [isLoaded, isSignedIn, user?.primaryEmailAddress?.emailAddress]);

  if (!isSignedIn || !isLoaded) return null;

  const name = user.fullName || user.firstName || user.username || "User";
  const email = user.primaryEmailAddress?.emailAddress || "";
  const avatar = user.imageUrl;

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
            <h1 className="text-base font-medium">Settings</h1>

            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="default"
                onClick={() => signOut({ redirectUrl: "/dashboard" })}
              >
                <LogOut className="h-4 w-4" />
                Logout
              </Button>
            </div>
          </div>
        </header>

        <div className="flex flex-1 flex-col p-4 md:p-6 gap-4">
          <div className="flex flex-col gap-4">
            <div className="relative overflow-hidden rounded-lg">
              <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-primary/15 via-transparent to-transparent" />
              <div className="flex items-center justify-between p-2">
                <div className="flex-1 pr-4">
                  <div className="text-base font-semibold">{name}</div>
                  <div className="text-sm text-muted-foreground">{email}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {employee?.department && (
                      <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs">
                        Dept: {employee.department}
                      </span>
                    )}
                    {employee?.role && (
                      <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs">
                        Role: {employee.role}
                      </span>
                    )}
                    {employee?.location && (
                      <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs">
                        {employee.location}
                      </span>
                    )}
                  </div>
                </div>
                <Avatar className="h-20 w-20 rounded-lg ring-2 ring-primary/30 ring-offset-2 ring-offset-background">
                  <AvatarImage src={avatar} alt={name} />
                  <AvatarFallback className="rounded-lg">U</AvatarFallback>
                </Avatar>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center text-sm text-muted-foreground">
                <Loader2 className="size-4 mr-2 animate-spin" /> Loading
                employee data...
              </div>
            ) : employee ? (
              <div className="w-full overflow-auto">
                <Table>
                  <TableBody>
                    {(
                      [
                        ["Employee ID", employee.employeeId],
                        ["Name", employee.name],
                        ["Email", employee.email],
                        ["Phone", employee.phoneNumber],
                        ["Location", employee.location],
                        ["Position", employee.position],
                        ["Department", employee.department],
                        ["Role", employee.role],
                        ["Employment Type", employee.employmentType],
                        ["Active", employee.isActive ? "Yes" : "No"],
                        ["Date of Birth", employee.dateOfBirth],
                        ["Date of Joining", employee.dateOfJoining],
                        ["Address", employee.address],
                        ["PIN Code", employee.pinCode],
                        ["Gender", employee.gender],
                        ["Reporting Manager", employee.reportingManager],
                        [
                          "Highest Qualification",
                          employee.highestQualification,
                        ],
                        ["Specialization", employee.specialization],
                        [
                          "Years in Specialization",
                          employee.yearsInSpecialization,
                        ],
                        ["Years of Experience", employee.yearsOfExperience],
                      ] as const
                    ).map(([label, value]) => {
                      if (value === undefined || value === null || value === "")
                        return null;
                      return (
                        <TableRow key={label} className="even:bg-muted/10">
                          <TableCell className="text-sm text-muted-foreground">
                            {label}
                          </TableCell>
                          <TableCell className="text-sm">
                            {String(value)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">
                No employee record found for {email}.
              </div>
            )}
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
