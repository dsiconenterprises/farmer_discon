"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import {
  Filter,
  CalendarIcon,
  Loader2,
  Calculator,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LayoutWrapper } from "@/components/layout-wrapper";

interface AttendanceRecord {
  _id: string;
  userEmail: string;
  userName?: string;
  date: string;
  checkInAt?: string;
  checkOutAt?: string;
  checkInLocation?: {
    latitude?: number;
    longitude?: number;
    countryName?: string;
    principalSubdivision?: string;
    city?: string;
    locality?: string;
  };
  checkOutLocation?: {
    latitude?: number;
    longitude?: number;
    countryName?: string;
    principalSubdivision?: string;
    city?: string;
    locality?: string;
  };
}

export default function AttendancePage() {
  const [items, setItems] = React.useState<AttendanceRecord[]>([]);
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(10);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = React.useState(false);
  const [isCalculatorSheetOpen, setIsCalculatorSheetOpen] =
    React.useState(false);
  const [searchInput, setSearchInput] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");

  // Filters
  const [date, setDate] = React.useState<Date | undefined>(undefined);
  const [month, setMonth] = React.useState("all");
  const [start, setStart] = React.useState<Date | undefined>(undefined);
  const [end, setEnd] = React.useState<Date | undefined>(undefined);

  // Calculator states
  const [calculatorMonth, setCalculatorMonth] = React.useState<string>("");
  const [calculatorYear, setCalculatorYear] = React.useState<number>(
    new Date().getFullYear()
  );
  const [calculatorLoading, setCalculatorLoading] = React.useState(false);
  const [calculatorResults, setCalculatorResults] = React.useState<
    Array<{
      employeeId: string;
      name: string;
      email: string;
      presentDays: number;
      absentDates: string[];
    }>
  >([]);

  const fetchAttendance = React.useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));
      // Moderator mode to allow HR to view all
      params.set("moderator", "true");
      if (date) params.set("date", format(date, "yyyy-MM-dd"));
      if (month && month !== "all") params.set("month", month);
      if (start) params.set("start", format(start, "yyyy-MM-dd"));
      if (end) params.set("end", format(end, "yyyy-MM-dd"));
      if (searchQuery) params.set("search", searchQuery);

      const res = await fetch(`/api/hr/attendance?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to fetch attendance");
      }
      setItems(data.attendance || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to fetch");
    } finally {
      setLoading(false);
    }
  }, [page, limit, date, month, start, end, searchQuery]);

  React.useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  // Debounce search input to avoid too many API calls
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
      setPage(1); // Reset to first page on search
    }, 500); // Wait 500ms after user stops typing

    return () => clearTimeout(timer);
  }, [searchInput]);

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage);
    }
  };

  const handleApplyFilters = () => {
    setIsFilterSheetOpen(false);
    setPage(1); // Reset to first page when applying filters
  };

  const handleResetFilters = () => {
    setDate(undefined);
    setMonth("all");
    setStart(undefined);
    setEnd(undefined);
    setPage(1);
  };

  // Helper function to calculate duration between check-in and check-out
  const calculateDuration = (
    checkInAt?: string,
    checkOutAt?: string
  ): string => {
    if (!checkInAt || !checkOutAt) return "-";

    const checkIn = new Date(checkInAt);
    const checkOut = new Date(checkOutAt);
    const diffMs = checkOut.getTime() - checkIn.getTime();

    if (diffMs < 0) return "-";

    const totalMinutes = Math.floor(diffMs / (1000 * 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours === 0) {
      return `${minutes}m`;
    }
    return `${hours}h ${minutes}m`;
  };

  const downloadEmployeeExcel = async (result: {
    employeeId: string;
    name: string;
    email: string;
    presentDays: number;
    absentDates: string[];
  }) => {
    try {
      const monthName = calculatorMonth
        ? format(new Date(2000, parseInt(calculatorMonth) - 1, 1), "MMMM")
        : "Month";
      const sanitizedName = result.name
        .replace(/[^a-z0-9]/gi, "_")
        .toLowerCase();
      const fileName = `${sanitizedName}_${monthName}_${calculatorYear}_attendance.csv`;

      // Fetch attendance records for this employee
      const params = new URLSearchParams();
      params.set("month", calculatorMonth);
      params.set("year", String(calculatorYear));
      params.set("moderator", "true");
      params.set("limit", "10000");
      params.set("search", result.email);

      const attendanceRes = await fetch(
        `/api/hr/attendance?${params.toString()}`
      );
      if (!attendanceRes.ok) {
        throw new Error("Failed to fetch attendance records");
      }
      const attendanceData = await attendanceRes.json();
      const attendanceRecords = attendanceData.attendance || [];

      // Create a map of date to attendance record
      const attendanceMap = new Map<string, AttendanceRecord>();
      attendanceRecords.forEach((record: AttendanceRecord) => {
        if (record.userEmail.toLowerCase() === result.email.toLowerCase()) {
          attendanceMap.set(record.date, record);
        }
      });

      // CSV Headers
      const headers = [
        "Date",
        "Status",
        "Check In Time",
        "Check Out Time",
        "Duration",
      ];
      const rows: string[][] = [headers];

      // Get all dates in the month
      const monthNum = parseInt(calculatorMonth);
      const startDate = new Date(Date.UTC(calculatorYear, monthNum - 1, 1));
      const endDate = new Date(Date.UTC(calculatorYear, monthNum, 0));
      const allDates: string[] = [];
      const currentDate = new Date(startDate);
      while (currentDate <= endDate) {
        const yyyy = currentDate.getUTCFullYear();
        const mm = String(currentDate.getUTCMonth() + 1).padStart(2, "0");
        const dd = String(currentDate.getUTCDate()).padStart(2, "0");
        allDates.push(`${yyyy}-${mm}-${dd}`);
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
      }

      const formatCSVValue = (value: string | undefined | null): string => {
        if (value === undefined || value === null || value === "") return "";
        return `"${String(value).replace(/"/g, '""')}"`;
      };

      // Add rows for each date
      allDates.forEach((date) => {
        const record = attendanceMap.get(date);
        if (record) {
          const checkInTime = record.checkInAt
            ? format(new Date(record.checkInAt), "HH:mm")
            : "-";
          const checkOutTime = record.checkOutAt
            ? format(new Date(record.checkOutAt), "HH:mm")
            : "-";
          const duration = calculateDuration(
            record.checkInAt,
            record.checkOutAt
          );
          rows.push([
            format(new Date(date + "T00:00:00Z"), "yyyy-MM-dd"),
            "Present",
            checkInTime,
            checkOutTime,
            duration,
          ]);
        } else {
          rows.push([
            format(new Date(date + "T00:00:00Z"), "yyyy-MM-dd"),
            "Absent",
            "-",
            "-",
            "-",
          ]);
        }
      });

      // Convert to CSV
      const csvContent = rows
        .map((row) => row.map(formatCSVValue).join(","))
        .join("\r\n");

      // Download
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", fileName);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success(`Downloaded attendance for ${result.name}`);
    } catch (error) {
      console.error("Error downloading employee Excel:", error);
      toast.error("Failed to download file");
    }
  };

  const downloadAllEmployeesExcel = () => {
    if (calculatorResults.length === 0) {
      toast.error("No data to export");
      return;
    }

    try {
      const monthName = calculatorMonth
        ? format(new Date(2000, parseInt(calculatorMonth) - 1, 1), "MMMM")
        : "Month";
      const fileName = `All_Employees_${monthName}_${calculatorYear}_attendance.csv`;

      // CSV Headers
      const headers = [
        "Employee Name",
        "Email",
        "Present Days",
        "Absent Days",
        "Total Days",
      ];
      const rows: string[][] = [headers];

      // Calculate total days in month
      const monthNum = parseInt(calculatorMonth);
      const startDate = new Date(Date.UTC(calculatorYear, monthNum - 1, 1));
      const endDate = new Date(Date.UTC(calculatorYear, monthNum, 0));
      const totalDays = endDate.getUTCDate();

      const formatCSVValue = (
        value: string | number | undefined | null
      ): string => {
        if (value === undefined || value === null || value === "") return "";
        return `"${String(value).replace(/"/g, '""')}"`;
      };

      // Add rows for each employee
      calculatorResults.forEach((result) => {
        rows.push([
          result.name,
          result.email,
          String(result.presentDays),
          String(result.absentDates.length),
          String(totalDays),
        ]);
      });

      // Convert to CSV
      const csvContent = rows
        .map((row) => row.map(formatCSVValue).join(","))
        .join("\r\n");

      // Download
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", fileName);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success(
        `Downloaded attendance for ${calculatorResults.length} employees`
      );
    } catch (error) {
      console.error("Error downloading all employees Excel:", error);
      toast.error("Failed to download file");
    }
  };

  const calculateAttendance = React.useCallback(async () => {
    if (!calculatorMonth) {
      toast.error("Please select a month");
      return;
    }

    try {
      setCalculatorLoading(true);

      // Fetch all employees
      const employeesRes = await fetch("/api/hr/employees?page=1&limit=10000");
      if (!employeesRes.ok) {
        throw new Error("Failed to fetch employees");
      }
      const employeesData = await employeesRes.json();
      const employees = employeesData.employees || [];

      if (employees.length === 0) {
        toast.error("No employees found");
        setCalculatorLoading(false);
        return;
      }

      // Calculate month range
      const monthNum = parseInt(calculatorMonth);
      const startDate = new Date(Date.UTC(calculatorYear, monthNum - 1, 1));
      const endDate = new Date(Date.UTC(calculatorYear, monthNum, 0)); // Last day of month

      // Get all dates in the month
      const allDates: string[] = [];
      const currentDate = new Date(startDate);
      while (currentDate <= endDate) {
        const yyyy = currentDate.getUTCFullYear();
        const mm = String(currentDate.getUTCMonth() + 1).padStart(2, "0");
        const dd = String(currentDate.getUTCDate()).padStart(2, "0");
        allDates.push(`${yyyy}-${mm}-${dd}`);
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
      }

      // Fetch attendance for the month for all employees
      const params = new URLSearchParams();
      params.set("month", calculatorMonth);
      params.set("year", String(calculatorYear));
      params.set("moderator", "true");
      params.set("limit", "10000"); // Get all records

      const attendanceRes = await fetch(
        `/api/hr/attendance?${params.toString()}`
      );
      if (!attendanceRes.ok) {
        throw new Error("Failed to fetch attendance");
      }
      const attendanceData = await attendanceRes.json();
      const attendanceRecords = attendanceData.attendance || [];

      // Group attendance by employee email
      const attendanceByEmail = new Map<string, Set<string>>();
      attendanceRecords.forEach((record: AttendanceRecord) => {
        if (!attendanceByEmail.has(record.userEmail)) {
          attendanceByEmail.set(record.userEmail, new Set());
        }
        attendanceByEmail.get(record.userEmail)?.add(record.date);
      });

      // Calculate results for each employee
      const results = employees.map(
        (emp: { _id: string; name: string; email: string }) => {
          const presentDates =
            attendanceByEmail.get(emp.email.toLowerCase()) || new Set<string>();
          const presentDays = presentDates.size;
          const absentDates = allDates.filter(
            (date) => !presentDates.has(date)
          );

          return {
            employeeId: emp._id,
            name: emp.name || "-",
            email: emp.email,
            presentDays,
            absentDates,
          };
        }
      );

      // Sort by name
      results.sort((a: { name: string }, b: { name: string }) =>
        a.name.localeCompare(b.name)
      );

      setCalculatorResults(results);
    } catch (error) {
      console.error("Error calculating attendance:", error);
      toast.error("Failed to calculate attendance");
    } finally {
      setCalculatorLoading(false);
    }
  }, [calculatorMonth, calculatorYear]);

  // Reset calculator results when sheet closes
  React.useEffect(() => {
    if (!isCalculatorSheetOpen) {
      setCalculatorResults([]);
      setCalculatorMonth("");
    }
  }, [isCalculatorSheetOpen]);

  // Calculate when month/year changes while sheet is open
  React.useEffect(() => {
    if (calculatorMonth && isCalculatorSheetOpen) {
      calculateAttendance();
    }
  }, [
    calculatorMonth,
    calculatorYear,
    isCalculatorSheetOpen,
    calculateAttendance,
  ]);

  const columns: ColumnDef<AttendanceRecord>[] = [
    {
      accessorKey: "userName",
      header: "Name",
      cell: ({ row }) => (
        <div className="font-medium">{row.original.userName || "-"}</div>
      ),
    },
    {
      accessorKey: "userEmail",
      header: "Email",
      cell: ({ row }) => (
        <div className="whitespace-nowrap text-sm max-w-[170px] truncate">
          {row.original.userEmail}
        </div>
      ),
    },
    {
      id: "checkIn",
      header: "Check In",
      cell: ({ row }) => {
        const checkIn = row.original.checkInAt
          ? format(new Date(row.original.checkInAt), "yyyy-MM-dd HH:mm")
          : "-";
        return <div>{checkIn}</div>;
      },
    },
    {
      id: "checkOut",
      header: "Check Out",
      cell: ({ row }) => {
        const checkOut = row.original.checkOutAt
          ? format(new Date(row.original.checkOutAt), "yyyy-MM-dd HH:mm")
          : "-";
        return <div>{checkOut}</div>;
      },
    },
    {
      id: "duration",
      header: "Duration",
      cell: ({ row }) => {
        const duration = calculateDuration(
          row.original.checkInAt,
          row.original.checkOutAt
        );
        return (
          <div className="font-medium">
            {duration !== "-" ? (
              <Badge variant="secondary">{duration}</Badge>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
          </div>
        );
      },
    },
    {
      id: "checkInLocation",
      header: "Check In Location",
      cell: ({ row }) => {
        const loc = row.original.checkInLocation;
        if (!loc) return <div className="text-muted-foreground">-</div>;

        // Build location string from available fields
        const parts: string[] = [];
        if (loc.locality) parts.push(loc.locality);
        if (loc.city) parts.push(loc.city);
        if (loc.principalSubdivision) parts.push(loc.principalSubdivision);
        if (loc.countryName) parts.push(loc.countryName);

        const locationStr = parts.length > 0 ? parts.join(", ") : "-";

        return (
          <div className="text-sm max-w-[300px] truncate" title={locationStr}>
            {locationStr}
          </div>
        );
      },
    },
    {
      id: "checkOutLocation",
      header: "Check Out Location",
      cell: ({ row }) => {
        const loc = row.original.checkOutLocation;
        if (!loc) return <div className="text-muted-foreground">-</div>;

        // Build location string from available fields
        const parts: string[] = [];
        if (loc.locality) parts.push(loc.locality);
        if (loc.city) parts.push(loc.city);
        if (loc.principalSubdivision) parts.push(loc.principalSubdivision);
        if (loc.countryName) parts.push(loc.countryName);

        const locationStr = parts.length > 0 ? parts.join(", ") : "-";

        return (
          <div className="text-sm max-w-[300px] truncate" title={locationStr}>
            {locationStr}
          </div>
        );
      },
    },
  ];

  return (
    <LayoutWrapper title="Manage Attendance">
      <div className="space-y-4">
        <DataTable
          columns={columns}
          data={items}
          loading={loading}
          customSearch={
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-8 w-full"
              />
            </div>
          }
          leftActions={
            <>
              <Sheet
                open={isCalculatorSheetOpen}
                onOpenChange={setIsCalculatorSheetOpen}
              >
                <SheetTrigger asChild>
                  <Button variant="default">
                    <Calculator className="size-4 mr-2" />
                    Calculate
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
                  <SheetHeader className="border-b">
                    <SheetTitle>Attendance Calculator</SheetTitle>
                    <SheetDescription>
                      Calculate attendance for all employees for a specific
                      month
                    </SheetDescription>
                  </SheetHeader>
                  <div className="space-y-4 px-4">
                    <div className="flex items-end gap-4">
                      <div className="grid grid-cols-2 gap-4 flex-1">
                        <div className="space-y-2">
                          <Label>Year</Label>
                          <Select
                            value={String(calculatorYear)}
                            onValueChange={(value) =>
                              setCalculatorYear(parseInt(value))
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Array.from({ length: 5 }, (_, i) => {
                                const year =
                                  new Date().getFullYear() - 2 + i;
                                return (
                                  <SelectItem
                                    key={year}
                                    value={String(year)}
                                  >
                                    {year}
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Month</Label>
                          <Select
                            value={calculatorMonth}
                            onValueChange={setCalculatorMonth}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select month" />
                            </SelectTrigger>
                            <SelectContent>
                              {Array.from({ length: 12 }).map((_, i) => {
                                const monthDate = new Date(2000, i, 1);
                                return (
                                  <SelectItem
                                    key={i + 1}
                                    value={String(i + 1)}
                                  >
                                    {format(monthDate, "MMMM")}
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="pb-0">
                        <Button
                          onClick={downloadAllEmployeesExcel}
                          disabled={
                            calculatorResults.length === 0 ||
                            calculatorLoading
                          }
                          className="whitespace-nowrap"
                        >
                          <Download className="size-4 mr-2" />
                          Download Excel
                        </Button>
                      </div>
                    </div>

                    {calculatorLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="size-6 animate-spin text-muted-foreground" />
                        <span className="ml-2 text-sm text-muted-foreground">
                          Calculating attendance...
                        </span>
                      </div>
                    ) : calculatorResults.length > 0 ? (
                      <div className="rounded-md border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Employee Name</TableHead>
                              <TableHead>Email</TableHead>
                              <TableHead className="text-center">
                                Present Days
                              </TableHead>
                              <TableHead className="text-center">
                                Absent Days
                              </TableHead>
                              <TableHead className="text-center">
                                Download
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {calculatorResults.map((result) => (
                              <TableRow key={result.employeeId}>
                                <TableCell className="font-medium">
                                  {result.name}
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground">
                                  {result.email}
                                </TableCell>
                                <TableCell className="text-center">
                                  <Badge
                                    variant="secondary"
                                    className="text-sm"
                                  >
                                    {result.presentDays}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-center">
                                  <Badge
                                    variant={
                                      result.absentDates.length > 0
                                        ? "destructive"
                                        : "outline"
                                    }
                                    className="text-sm"
                                  >
                                    {result.absentDates.length}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-center">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      downloadEmployeeExcel(result)
                                    }
                                    className="h-8"
                                  >
                                    <Download className="size-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    ) : calculatorMonth ? (
                      <div className="text-center py-8 text-muted-foreground">
                        No data available for the selected month
                      </div>
                    ) : (
                      <div className="text-center py-8 text-muted-foreground">
                        Please select a month to calculate attendance
                      </div>
                    )}
                  </div>
                </SheetContent>
              </Sheet>
              <Sheet
                open={isFilterSheetOpen}
                onOpenChange={setIsFilterSheetOpen}
              >
                <SheetTrigger asChild>
                  <Button variant="outline">
                    <Filter className="size-4 mr-2" />
                    Filters
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-full sm:max-w-sm overflow-y-auto">
                  <SheetHeader className="border-b">
                    <SheetTitle>Filter Attendance</SheetTitle>
                    <SheetDescription>
                      Apply filters to narrow down attendance records
                    </SheetDescription>
                  </SheetHeader>
                  <div className="space-y-4 px-4">
                    <div className="space-y-2">
                      <Label>Specific Date</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !date && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {date
                              ? format(date, "MMM dd, yyyy")
                              : "Select date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent
                          className="w-auto p-0"
                          align="start"
                        >
                          <Calendar
                            mode="single"
                            selected={date}
                            onSelect={setDate}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div className="space-y-2">
                      <Label>Month</Label>
                      <Select value={month} onValueChange={setMonth}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="All" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All</SelectItem>
                          {Array.from({ length: 12 }).map((_, i) => {
                            const monthDate = new Date(2000, i, 1);
                            return (
                              <SelectItem key={i + 1} value={String(i + 1)}>
                                {format(monthDate, "MMMM")}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Start Date</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !start && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {start
                              ? format(start, "MMM dd, yyyy")
                              : "Select date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent
                          className="w-auto p-0"
                          align="start"
                        >
                          <Calendar
                            mode="single"
                            selected={start}
                            onSelect={setStart}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div className="space-y-2">
                      <Label>End Date</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !end && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {end
                              ? format(end, "MMM dd, yyyy")
                              : "Select date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent
                          className="w-auto p-0"
                          align="start"
                        >
                          <Calendar
                            mode="single"
                            selected={end}
                            onSelect={setEnd}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                  <SheetFooter className="border-t">
                    <Button
                      variant="outline"
                      onClick={() => {
                        handleResetFilters();
                      }}
                    >
                      Reset
                    </Button>
                    <Button onClick={handleApplyFilters} disabled={loading}>
                      {loading ? (
                        <>
                          <Loader2 className="size-4 mr-2 animate-spin" />
                          Applying
                        </>
                      ) : (
                        "Apply Filters"
                      )}
                    </Button>
                  </SheetFooter>
                </SheetContent>
              </Sheet>
            </>
          }
        />
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-2 py-4">
            <div className="flex items-center gap-2">
              <p className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </p>
              <p className="text-sm text-muted-foreground">
                ({total} total items)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(page - 1)}
                disabled={page <= 1 || loading}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(page + 1)}
                disabled={page >= totalPages || loading}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </LayoutWrapper>
  );
}
