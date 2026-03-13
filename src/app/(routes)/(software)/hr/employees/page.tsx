"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { EmployeeForm } from "@/components/hr/employee-form";
import { Plus, Pencil, Trash2, Upload, Info, Download } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getDepartmentById } from "@/lib/departments-roles";
import { RouteAccessSheet } from "@/components/hr/route-access-sheet";
import { LayoutWrapper } from "@/components/layout-wrapper";

interface Employee {
  _id: string;
  employeeId: string;
  name: string;
  email?: string;
  phoneNumber: string;
  bankDetails?: {
    accountNumber?: string;
    ifscCode?: string;
    bankName?: string;
    accountHolderName?: string;
  };
  location: string;
  position: string;
  department?: string;
  role?: string;
  employmentType?: "Permanent" | "Contract" | "Intern";
  isActive?: boolean;
  gender?: "Male" | "Female" | "Other" | "Prefer not to say";
  dateOfBirth?: string;
  address?: string;
  pinCode?: string;
  motherName?: string;
  fatherName?: string;
  dateOfJoining?: string;
  aadharCardNumber?: string;
  panCard?: string;
  pfUANNumber?: string;
  pfNominee?: string;
  esiNumber?: string;
  esiNominee?: string;
  reportingManager?: string;
  highestQualification?: string;
  specialization?: string;
  yearsInSpecialization?: string;
  yearsOfExperience?: string;
  universityName?: string;
  references?: string;
  maritalStatus?: "Single" | "Married" | "Divorced" | "Widowed";
  dateOfWedding?: string;
  spouseName?: string;
  spouseDOB?: string;
  childrenDetails?: string;
  currentProject?: string;
}

export default function EmployeesPage() {
  const [employees, setEmployees] = React.useState<Employee[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [total, setTotal] = React.useState(0);
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [selectedEmployee, setSelectedEmployee] =
    React.useState<Employee | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [employeeToDelete, setEmployeeToDelete] =
    React.useState<Employee | null>(null);

  const fetchEmployees = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/hr/employees?page=1&limit=1000");
      if (!response.ok) {
        throw new Error("Failed to fetch employees");
      }
      const data = await response.json();
      setEmployees(data.employees);
      setTotal(data.pagination.total);
    } catch (error) {
      toast.error("Failed to load employees");
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const handleAddEmployee = () => {
    setSelectedEmployee(null);
    setIsFormOpen(true);
  };

  const handleEditEmployee = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsFormOpen(true);
  };

  const handleDeleteClick = (employee: Employee) => {
    setEmployeeToDelete(employee);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!employeeToDelete) return;

    try {
      const response = await fetch(
        `/api/hr/employees/${employeeToDelete._id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete employee");
      }

      toast.success("Employee deleted successfully");
      setDeleteDialogOpen(false);
      setEmployeeToDelete(null);
      fetchEmployees();
    } catch (error) {
      toast.error("Failed to delete employee");
      console.error(error);
    }
  };

  const handleFormSuccess = () => {
    fetchEmployees();
  };

  const exportAllEmployees = async () => {
    try {
      setLoading(true);
      // Fetch all employees without pagination
      const response = await fetch("/api/hr/employees?page=1&limit=10000");
      if (!response.ok) {
        throw new Error("Failed to fetch employees");
      }
      const data = await response.json();
      const allEmployees = data.employees;

      if (allEmployees.length === 0) {
        toast.error("No employees to export");
        return;
      }

      // Format CSV value function
      const formatCSVValue = (value: string | undefined | null): string => {
        if (value === undefined || value === null || value === "") return "";
        return `"${String(value).replace(/"/g, '""')}"`;
      };

      // CSV headers matching the template
      const headers = [
        "Employee ID",
        "Name",
        "Email",
        "Phone Number",
        "Location",
        "Position",
        "Department",
        "Role",
        "Employment Type",
        "Is Active",
        "Gender",
        "Date of Birth",
        "Address",
        "Pin Code",
        "Mother's Name",
        "Father's Name",
        "Date of Joining",
        "Aadhar Card Number",
        "PAN Card",
        "PF UAN Number",
        "PF Nominee",
        "ESI Number",
        "ESI Nominee",
        "Reporting Manager",
        "Highest Qualification",
        "Specialization",
        "Years in Specialization",
        "Years of Experience",
        "University Name",
        "References",
        "Marital Status",
        "Date of Wedding",
        "Spouse Name",
        "Spouse DOB",
        "Children Details",
        "Account Number",
        "Account Holder Name",
        "IFSC Code",
        "Bank Name",
      ];

      // Build CSV rows
      const csvRows = [
        headers.map(formatCSVValue).join(","),
        ...allEmployees.map((employee: Employee) => {
          return [
            formatCSVValue(employee.employeeId),
            formatCSVValue(employee.name),
            formatCSVValue(employee.email),
            formatCSVValue(employee.phoneNumber),
            formatCSVValue(employee.location),
            formatCSVValue(employee.position),
            formatCSVValue(employee.department),
            formatCSVValue(employee.role),
            formatCSVValue(employee.employmentType),
            formatCSVValue(employee.isActive !== false ? "true" : "false"),
            formatCSVValue(employee.gender),
            formatCSVValue(employee.dateOfBirth),
            formatCSVValue(employee.address),
            formatCSVValue(employee.pinCode),
            formatCSVValue(employee.motherName),
            formatCSVValue(employee.fatherName),
            formatCSVValue(employee.dateOfJoining),
            formatCSVValue(employee.aadharCardNumber),
            formatCSVValue(employee.panCard),
            formatCSVValue(employee.pfUANNumber),
            formatCSVValue(employee.pfNominee),
            formatCSVValue(employee.esiNumber),
            formatCSVValue(employee.esiNominee),
            formatCSVValue(employee.reportingManager),
            formatCSVValue(employee.highestQualification),
            formatCSVValue(employee.specialization),
            formatCSVValue(employee.yearsInSpecialization),
            formatCSVValue(employee.yearsOfExperience),
            formatCSVValue(employee.universityName),
            formatCSVValue(employee.references),
            formatCSVValue(employee.maritalStatus),
            formatCSVValue(employee.dateOfWedding),
            formatCSVValue(employee.spouseName),
            formatCSVValue(employee.spouseDOB),
            formatCSVValue(employee.childrenDetails),
            formatCSVValue(employee.bankDetails?.accountNumber),
            formatCSVValue(employee.bankDetails?.accountHolderName),
            formatCSVValue(employee.bankDetails?.ifscCode),
            formatCSVValue(employee.bankDetails?.bankName),
          ].join(",");
        }),
      ];

      const csvContent = csvRows.join("\r\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        `employees_export_${format(new Date(), "yyyy-MM-dd")}.csv`
      );
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${allEmployees.length} employees successfully`);
    } catch (error) {
      toast.error("Failed to export employees");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const downloadCSVTemplate = () => {
    // Proper CSV formatting function - always quote to be safe
    const formatCSVValue = (value: string): string => {
      if (value === "") return "";
      // Escape quotes by doubling them, then wrap in quotes
      return `"${value.replace(/"/g, '""')}"`;
    };

    const headers = [
      "Employee ID",
      "Name",
      "Email",
      "Phone Number",
      "Location",
      "Position",
      "Department",
      "Role",
      "Employment Type",
      "Is Active",
      "Gender",
      "Date of Birth",
      "Address",
      "Pin Code",
      "Mother's Name",
      "Father's Name",
      "Date of Joining",
      "Aadhar Card Number",
      "PAN Card",
      "PF UAN Number",
      "PF Nominee",
      "ESI Number",
      "ESI Nominee",
      "Reporting Manager",
      "Highest Qualification",
      "Specialization",
      "Years in Specialization",
      "Years of Experience",
      "University Name",
      "References",
      "Marital Status",
      "Date of Wedding",
      "Spouse Name",
      "Spouse DOB",
      "Children Details",
      "Account Number",
      "Account Holder Name",
      "IFSC Code",
      "Bank Name",
    ];

    const exampleRow = [
      "EMP001",
      "John Doe",
      "john.doe@example.com",
      "+1234567890",
      "New York, USA",
      "Software Engineer",
      "it-engineering",
      "Mid - Software Engineer / Network Engineer / QA Tester",
      "Permanent",
      "true",
      "Male",
      "1990-01-15",
      "123 Main St, New York, NY",
      "10001",
      "Jane Doe",
      "John Doe Sr",
      "2020-01-15",
      "1234 5678 9012",
      "ABCDE1234F",
      "123456789012",
      "Jane Doe",
      "ESI123456",
      "Jane Doe",
      "",
      "B.Tech",
      "Computer Science",
      "5",
      "10",
      "MIT",
      "Reference details here",
      "Married",
      "2015-06-20",
      "Jane Doe",
      "1992-03-10",
      "Child 1: Age 5, Child 2: Age 3",
      "1234567890",
      "John Doe",
      "SBIN0001234",
      "State Bank of India",
    ];

    // Build CSV content - header row and example data row
    const csvRows = [
      headers.map(formatCSVValue).join(","),
      exampleRow.map(formatCSVValue).join(","),
    ];

    const csvContent = csvRows.join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "employee_import_template.csv");
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV template downloaded successfully");
  };

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileImport = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".csv")) {
      toast.error("Please upload a CSV file");
      return;
    }

    try {
      const text = await file.text();
      const lines = text
        .split("\n")
        .filter((line) => line.trim() && !line.startsWith("Notes:"));

      if (lines.length < 2) {
        toast.error(
          "CSV file must have at least a header row and one data row"
        );
        return;
      }

      // Simple CSV parser that handles quoted values
      const parseCSVLine = (line: string): string[] => {
        const result: string[] = [];
        let current = "";
        let inQuotes = false;

        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === "," && !inQuotes) {
            result.push(current.trim());
            current = "";
          } else {
            current += char;
          }
        }
        result.push(current.trim());
        return result;
      };

      const headers = parseCSVLine(lines[0]).map((h) =>
        h.replace(/^"|"$/g, "").trim()
      );
      const dataRows = lines.slice(1).filter((line) => line.trim());

      if (dataRows.length === 0) {
        toast.error("No data rows found in CSV file");
        return;
      }

      setLoading(true);
      let successCount = 0;
      let errorCount = 0;

      for (const row of dataRows) {
        const values = parseCSVLine(row).map((v) =>
          v.replace(/^"|"$/g, "").trim()
        );
        const employeeData: any = {};

        headers.forEach((header, index) => {
          const value = values[index] || "";
          const normalizedHeader = header.toLowerCase().replace(/\s+/g, "");

          switch (normalizedHeader) {
            case "employeeid":
              employeeData.employeeId = value;
              break;
            case "name":
              employeeData.name = value;
              break;
            case "email":
              employeeData.email = value || undefined;
              break;
            case "phonenumber":
              employeeData.phoneNumber = value;
              break;
            case "location":
              employeeData.location = value;
              break;
            case "position":
              employeeData.position = value;
              break;
            case "department":
              employeeData.department = value || undefined;
              break;
            case "role":
              employeeData.role = value || undefined;
              break;
            case "employmenttype":
              employeeData.employmentType = value || undefined;
              break;
            case "isactive":
              employeeData.isActive = value.toLowerCase() === "true";
              break;
            case "gender":
              employeeData.gender = value || undefined;
              break;
            case "dateofbirth":
              employeeData.dateOfBirth = value || undefined;
              break;
            case "address":
              employeeData.address = value || undefined;
              break;
            case "pincode":
              employeeData.pinCode = value || undefined;
              break;
            case "mother'sname":
            case "mothersname":
              employeeData.motherName = value || undefined;
              break;
            case "father'sname":
            case "fathersname":
              employeeData.fatherName = value || undefined;
              break;
            case "dateofjoining":
              employeeData.dateOfJoining = value || undefined;
              break;
            case "aadharcardnumber":
              employeeData.aadharCardNumber = value || undefined;
              break;
            case "pancard":
              employeeData.panCard = value || undefined;
              break;
            case "pfuannumber":
              employeeData.pfUANNumber = value || undefined;
              break;
            case "pfnominee":
              employeeData.pfNominee = value || undefined;
              break;
            case "esinumber":
              employeeData.esiNumber = value || undefined;
              break;
            case "esinominee":
              employeeData.esiNominee = value || undefined;
              break;
            case "reportingmanager":
              employeeData.reportingManager = value || undefined;
              break;
            case "highestqualification":
              employeeData.highestQualification = value || undefined;
              break;
            case "specialization":
              employeeData.specialization = value || undefined;
              break;
            case "yearsinspecialization":
              employeeData.yearsInSpecialization = value || undefined;
              break;
            case "yearsofexperience":
              employeeData.yearsOfExperience = value || undefined;
              break;
            case "universityname":
              employeeData.universityName = value || undefined;
              break;
            case "references":
              employeeData.references = value || undefined;
              break;
            case "maritalstatus":
              employeeData.maritalStatus = value || undefined;
              break;
            case "dateofwedding":
              employeeData.dateOfWedding = value || undefined;
              break;
            case "spousename":
              employeeData.spouseName = value || undefined;
              break;
            case "spousedob":
              employeeData.spouseDOB = value || undefined;
              break;
            case "childrendetails":
              employeeData.childrenDetails = value || undefined;
              break;
            case "accountnumber":
              if (!employeeData.bankDetails) employeeData.bankDetails = {};
              employeeData.bankDetails.accountNumber = value || undefined;
              break;
            case "accountholdername":
              if (!employeeData.bankDetails) employeeData.bankDetails = {};
              employeeData.bankDetails.accountHolderName = value || undefined;
              break;
            case "ifsccode":
              if (!employeeData.bankDetails) employeeData.bankDetails = {};
              employeeData.bankDetails.ifscCode = value || undefined;
              break;
            case "bankname":
              if (!employeeData.bankDetails) employeeData.bankDetails = {};
              employeeData.bankDetails.bankName = value || undefined;
              break;
          }
        });

        try {
          const response = await fetch("/api/hr/employees", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(employeeData),
          });

          if (response.ok) {
            successCount++;
          } else {
            errorCount++;
          }
        } catch (error) {
          errorCount++;
        }
      }

      toast.success(
        `Import completed: ${successCount} successful, ${errorCount} failed`
      );
      fetchEmployees();

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      toast.error("Failed to import CSV file");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const columns: ColumnDef<Employee>[] = [
    {
      accessorKey: "employeeId",
      header: "Employee ID",
      cell: ({ row }) => (
        <div className="font-medium">{row.original.employeeId}</div>
      ),
    },
    {
      accessorKey: "name",
      header: "Name",
    },
    {
      accessorKey: "email",
      header: "Email ID",
      cell: ({ row }) => row.original.email || "-",
    },
    {
      accessorKey: "phoneNumber",
      header: "Phone Number",
    },
    {
      accessorKey: "department",
      header: "Department",
      cell: ({ row }) => {
        const dept = row.original.department;
        return dept ? getDepartmentById(dept)?.name || dept : "-";
      },
    },
    {
      accessorKey: "location",
      header: "Location",
    },
    {
      accessorKey: "isActive",
      header: "Status",
      cell: ({ row }) => {
        const isActive = row.original.isActive !== false;
        return (
          <span
            className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${isActive
              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
              : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
              }`}
          >
            {isActive ? "Active" : "Inactive"}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              handleEditEmployee(row.original);
            }}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              handleDeleteClick(row.original);
            }}
          >
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <LayoutWrapper title="Manage Employees">

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv"
        onChange={handleFileImport}
        className="hidden"
      />
      <DataTable
        columns={columns}
        data={employees}
        searchKey="name"
        searchPlaceholder="Search employees..."
        loading={loading}
        leftActions={
          <div className="hidden sm:flex sm:gap-2">

            <Button
              variant="default"
              className="hidden sm:flex"
              onClick={handleAddEmployee}
            >
              <Plus className="size-4" />
              Add Employee
            </Button>
            <RouteAccessSheet />
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={downloadCSVTemplate}
                  >
                    <Info className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Download CSV template</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Button variant="outline" onClick={handleImportClick}>
              <Upload className="size-4" />
              Import
            </Button>
            <Button
              variant="outline"
              onClick={exportAllEmployees}
              disabled={loading}
            >
              <Download className="size-4" />
              Export All
            </Button>
          </div>
        }
      />


      <EmployeeForm
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        employee={selectedEmployee}
        onSuccess={handleFormSuccess}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              employee "{employeeToDelete?.name}" from the system.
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
    </LayoutWrapper>
  );
}
