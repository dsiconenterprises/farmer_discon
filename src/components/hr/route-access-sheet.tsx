"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Pencil, Trash2, Loader2, Save, Shield } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { getRoutesForAccessManagement } from "@/lib/routes";
import { ScrollArea } from "@/components/ui/scroll-area";

interface AccessRecord {
  _id: string;
  email: string;
  routes: string[];
}

interface Employee {
  _id: string;
  name: string;
  email?: string;
}

// Get routes from app-sidebar (single source of truth)
const AVAILABLE_ROUTES = getRoutesForAccessManagement();

export function RouteAccessSheet() {
  const [open, setOpen] = useState(false);
  const [accessRecords, setAccessRecords] = useState<AccessRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [selectedRoutes, setSelectedRoutes] = useState<string[]>([]);
  const [editingRecord, setEditingRecord] = useState<AccessRecord | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState<AccessRecord | null>(
    null
  );
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);

  useEffect(() => {
    if (open) {
      fetchAccessRecords();
      fetchEmployees();
    }
  }, [open]);

  const fetchEmployees = async () => {
    setEmployeesLoading(true);
    try {
      const response = await fetch("/api/hr/employees?limit=1000");
      if (!response.ok) throw new Error("Failed to fetch employees");
      const data = await response.json();
      // Only keep employees with emails
      setEmployees((data.employees || []).filter((emp: Employee) => emp.email));
    } catch (error) {
      console.error("Failed to load employees", error);
    } finally {
      setEmployeesLoading(false);
    }
  };

  const fetchAccessRecords = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/hr/access");
      if (!response.ok) {
        throw new Error("Failed to fetch access records");
      }
      const data = await response.json();
      setAccessRecords(data.access || []);
    } catch (error) {
      toast.error("Failed to load access records");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNew = () => {
    setEditingRecord(null);
    setNewEmail("");
    setSelectedRoutes([]);
  };

  const handleEdit = (record: AccessRecord) => {
    setEditingRecord(record);
    setNewEmail(record.email);
    setSelectedRoutes([...record.routes]);
  };

  const handleRouteToggle = (route: string) => {
    if (selectedRoutes.includes(route)) {
      setSelectedRoutes(selectedRoutes.filter((r) => r !== route));
    } else {
      setSelectedRoutes([...selectedRoutes, route]);
    }
  };

  const handleSave = async () => {
    if (!newEmail || !newEmail.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }

    if (selectedRoutes.length === 0) {
      toast.error("Please select at least one route");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/hr/access", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: newEmail,
          routes: selectedRoutes,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to save access");
      }

      toast.success(
        editingRecord
          ? "Access updated successfully"
          : "Access granted successfully"
      );
      fetchAccessRecords();
      handleAddNew();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save access"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (record: AccessRecord) => {
    setRecordToDelete(record);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!recordToDelete) return;

    try {
      const response = await fetch(
        `/api/hr/access?email=${encodeURIComponent(recordToDelete.email)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete access");
      }

      toast.success("Access removed successfully");
      setDeleteDialogOpen(false);
      setRecordToDelete(null);
      fetchAccessRecords();
    } catch (error) {
      toast.error("Failed to delete access");
      console.error(error);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline">
            <Shield className="mr-2 h-4 w-4" />
            Manage Access
          </Button>
        </SheetTrigger>
        <SheetContent className="w-full sm:max-w-2xl flex flex-col p-0">
          <SheetHeader className="px-6 pt-6 pb-4 border-b">
            <SheetTitle>Route Access Management</SheetTitle>
            <SheetDescription>
              Manage user access to protected routes. Grant or revoke access by
              email.
            </SheetDescription>
          </SheetHeader>

          <div className="flex flex-col lg:flex-row gap-3 p-3 flex-1 min-h-0 overflow-hidden">
            {/* Add/Edit Form - 3 parts */}
            <div className="flex-4 min-w-0 flex flex-col border rounded-lg p-3">
              <div className="flex items-center justify-between mb-3 shrink-0">
                <h3 className="text-sm font-semibold">
                  {editingRecord ? "Edit Access" : "Grant New Access"}
                </h3>
                {editingRecord && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-sm px-2"
                    onClick={handleAddNew}
                  >
                    Cancel
                  </Button>
                )}
              </div>
              <div className="flex flex-col space-y-3 flex-1 min-h-0">
                <div className="shrink-0">
                  <Label htmlFor="employee" className="text-sm">
                    Select Employee *
                  </Label>
                  <Select
                    value={newEmail}
                    onValueChange={(value) => setNewEmail(value)}
                    disabled={saving || employeesLoading}
                  >
                    <SelectTrigger id="employee" className="mt-1 h-8 text-xs w-full">
                      <SelectValue placeholder={employeesLoading ? "Loading employees..." : "Select an employee"} />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((emp) => (
                        <SelectItem key={emp._id} value={emp.email || ""}>
                          {emp.name} ({emp.email})
                        </SelectItem>
                      ))}
                      {newEmail && !employees.find((e) => e.email === newEmail) && (
                        <SelectItem value={newEmail}>
                          {newEmail} (External/Unknown)
                        </SelectItem>
                      )}
                      {employees.length === 0 && !employeesLoading && (
                        <div className="p-2 text-xs text-muted-foreground text-center">
                          No employees with email found
                        </div>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col flex-1 min-h-0">
                  <Label className="mb-1 text-sm">Select Routes *</Label>
                  <ScrollArea className="flex-1 border rounded-md h-[70%]">
                    <div className="p-2 space-y-1">
                      {AVAILABLE_ROUTES.map((route) => (
                        <div
                          key={route.value}
                          className="flex items-center space-x-2 py-0.5"
                        >
                          <Checkbox
                            id={route.value}
                            checked={selectedRoutes.includes(route.value)}
                            onCheckedChange={() =>
                              handleRouteToggle(route.value)
                            }
                            disabled={saving}
                            className="h-3.5 w-3.5"
                          />
                          <Label
                            htmlFor={route.value}
                            className="text-sm font-normal cursor-pointer flex-1 truncate"
                          >
                            {route.label}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full shrink-0 h-8 text-xs"
                >
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-3 w-3" />
                      {editingRecord ? "Update Access" : "Grant Access"}
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Access Records List - 2 parts */}
            <div className="flex-5 min-w-0 flex flex-col space-y-2">
              {loading ? (
                <div className="flex items-center justify-center py-12 flex-1">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : accessRecords.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-xs flex-1 flex items-center justify-center">
                  No access records found. Grant access to get started.
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col border rounded-lg">
                  <ScrollArea className="flex-1 h-[70%]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-sm h-8">Email</TableHead>
                          <TableHead className="text-right text-sm h-8 w-[60px]">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {accessRecords.map((record) => (
                          <React.Fragment key={record._id}>
                            <TableRow>
                              <TableCell className="font-medium p-2 max-w-0">
                                <Accordion
                                  type="single"
                                  collapsible
                                  className="w-full"
                                >
                                  <AccordionItem
                                    value={`routes-${record._id}`}
                                    className="border-0"
                                  >
                                    <AccordionTrigger className="py-0 px-0 hover:no-underline">
                                      <div className="flex items-center justify-between w-full pr-2 min-w-0">
                                        <span className="text-xs truncate block min-w-0">
                                          {employees.find(e => e.email === record.email)?.name || record.email}
                                        </span>
                                      </div>
                                    </AccordionTrigger>
                                    <AccordionContent className="px-0 pb-2">
                                      <div className="space-y-1">
                                        <div className="text-[10px] font-medium text-muted-foreground mb-1">
                                          Granted Routes:
                                        </div>
                                        <div className="flex flex-wrap gap-1">
                                          {record.routes.length === 0 ? (
                                            <span className="text-muted-foreground text-[10px]">
                                              No routes granted
                                            </span>
                                          ) : (
                                            record.routes.map((route) => {
                                              const routeInfo =
                                                AVAILABLE_ROUTES.find(
                                                  (r) => r.value === route
                                                );
                                              return (
                                                <span
                                                  key={route}
                                                  className="inline-flex items-center rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                                                >
                                                  {routeInfo?.label || route}
                                                </span>
                                              );
                                            })
                                          )}
                                        </div>
                                      </div>
                                    </AccordionContent>
                                  </AccordionItem>
                                </Accordion>
                              </TableCell>
                              <TableCell className="text-right p-2 w-[60px]">
                                <div
                                  className="flex items-center justify-end gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEdit(record);
                                    }}
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteClick(record);
                                    }}
                                  >
                                    <Trash2 className="h-3 w-3 text-destructive" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          </React.Fragment>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </div>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will remove all route access
              for "{employees.find(e => e.email === recordToDelete?.email)?.name || recordToDelete?.email}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
