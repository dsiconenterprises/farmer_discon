"use client";

import * as React from "react";
import { useForm, useFormState } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";
import { CalendarIcon, Plus } from "lucide-react";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  departmentsConfig,
  getRolesByDepartment,
} from "@/lib/departments-roles";
import { LocationManagerSheet } from "@/components/hr/location-manager-sheet";
import { ProjectManagerSheet } from "@/components/hr/project-manager-sheet";

const employeeSchema = z.object({
  employeeId: z.string().min(1, "Employee ID is required"),
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address").min(1, "Email is required"),
  phoneNumber: z.string().min(1, "Phone number is required"),
  bankDetails: z.object({
    accountNumber: z.string().min(1, "Account number is required"),
    ifscCode: z.string().min(1, "IFSC code is required"),
    bankName: z.string().min(1, "Bank name is required"),
    accountHolderName: z.string().min(1, "Account holder name is required"),
  }),
  location: z.string().min(1, "Location is required"),
  position: z.string().optional(),
  department: z.string().optional(),
  role: z.string().optional(),
  employmentType: z.enum(["Permanent", "Contract", "Intern"]).optional(),
  isActive: z.boolean().default(true),
  gender: z.enum(["Male", "Female", "Other", "Prefer not to say"]).optional(),
  dateOfBirth: z.date().optional().or(z.string().optional()),
  address: z.string().optional(),
  pinCode: z.string().optional(),
  motherName: z.string().optional(),
  fatherName: z.string().optional(),
  // Employment details
  dateOfJoining: z.date().optional().or(z.string().optional()),
  aadharCardNumber: z.string().optional(),
  panCard: z.string().optional(),
  pfUANNumber: z.string().optional(),
  pfNominee: z.string().optional(),
  esiNumber: z.string().optional(),
  esiNominee: z.string().optional(),
  reportingManager: z.string().optional(),
  // Education
  highestQualification: z.string().optional(),
  specialization: z.string().optional(),
  yearsInSpecialization: z.string().optional(),
  yearsOfExperience: z.string().optional(),
  universityName: z.string().optional(),
  // References
  references: z.string().optional(),
  // Family
  maritalStatus: z
    .enum(["Single", "Married", "Divorced", "Widowed"])
    .optional(),
  dateOfWedding: z.date().optional().or(z.string().optional()),
  spouseName: z.string().optional(),
  spouseDOB: z.date().optional().or(z.string().optional()),
  childrenDetails: z.string().optional(),
  currentProject: z.string().optional(),
});

type EmployeeFormValues = z.infer<typeof employeeSchema>;

interface EmployeeFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: {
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
    position?: string;
    department?: string;
    role?: string;
    employmentType?: "Permanent" | "Contract" | "Intern";
    isActive?: boolean;
    gender?: "Male" | "Female" | "Other" | "Prefer not to say";
    dateOfBirth?: string | Date;
    address?: string;
    pinCode?: string;
    motherName?: string;
    fatherName?: string;
    dateOfJoining?: string | Date;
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
    dateOfWedding?: string | Date;
    spouseName?: string;
    spouseDOB?: string | Date;
    childrenDetails?: string;
    currentProject?: string;
  } | null;
  onSuccess: () => void;
}

export function EmployeeForm({
  open,
  onOpenChange,
  employee,
  onSuccess,
}: EmployeeFormProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [employees, setEmployees] = React.useState<
    Array<{ _id: string; employeeId: string; name: string }>
  >([]);

  // Project & Location State
  const [projects, setProjects] = React.useState<Array<{ _id: string; name: string }>>([]);
  const [locations, setLocations] = React.useState<Array<{ _id: string; name: string }>>([]);
  const [projectSheetOpen, setProjectSheetOpen] = React.useState(false);
  const [locationSheetOpen, setLocationSheetOpen] = React.useState(false);

  const fetchLists = React.useCallback(async () => {
    try {
      const [empRes, projRes, locRes] = await Promise.all([
        fetch("/api/hr/employees?limit=1000"),
        fetch("/api/hr/employees/projects?limit=1000"),
        fetch("/api/hr/employees/locations"),
      ]);

      if (empRes.ok) {
        const data = await empRes.json();
        setEmployees(data.employees || []);
      }
      if (projRes.ok) {
        const data = await projRes.json();
        setProjects(data.projects || []);
      }
      if (locRes.ok) {
        const data = await locRes.json();
        setLocations(data.locations || []);
      }
    } catch (err) {
      console.error("Failed to fetch lists:", err);
    }
  }, []);

  React.useEffect(() => {
    if (open) {
      fetchLists();
    }
  }, [open, fetchLists]);

  const form = useForm<EmployeeFormValues>({
    // @ts-expect-error - Type mismatch between zod schema and react-hook-form types
    resolver: zodResolver(employeeSchema),
    mode: "onTouched",
    defaultValues: {
      employeeId: employee?.employeeId || "",
      name: employee?.name || "",
      email: employee?.email || "",
      phoneNumber: employee?.phoneNumber || "",
      bankDetails: employee?.bankDetails || {
        accountNumber: "",
        ifscCode: "",
        bankName: "",
        accountHolderName: "",
      },
      location: employee?.location || "",
      position: employee?.position || "",
      department: employee?.department || "",
      role: employee?.role || "",
      employmentType: employee?.employmentType || undefined,
      isActive: employee?.isActive ?? true,
      gender: employee?.gender || undefined,
      dateOfBirth: employee?.dateOfBirth
        ? typeof employee.dateOfBirth === "string"
          ? new Date(employee.dateOfBirth)
          : employee.dateOfBirth
        : undefined,
      address: employee?.address || "",
      pinCode: employee?.pinCode || "",
      motherName: employee?.motherName || "",
      fatherName: employee?.fatherName || "",
      dateOfJoining: employee?.dateOfJoining
        ? typeof employee.dateOfJoining === "string"
          ? new Date(employee.dateOfJoining)
          : employee.dateOfJoining
        : undefined,
      aadharCardNumber: employee?.aadharCardNumber || "",
      panCard: employee?.panCard || "",
      pfUANNumber: employee?.pfUANNumber || "",
      pfNominee: employee?.pfNominee || "",
      esiNumber: employee?.esiNumber || "",
      esiNominee: employee?.esiNominee || "",
      reportingManager: employee?.reportingManager || "",
      highestQualification: employee?.highestQualification || "",
      specialization: employee?.specialization || "",
      yearsInSpecialization: employee?.yearsInSpecialization || "",
      yearsOfExperience: employee?.yearsOfExperience || "",
      universityName: employee?.universityName || "",
      references: employee?.references || "",
      maritalStatus: employee?.maritalStatus || undefined,
      dateOfWedding: employee?.dateOfWedding
        ? typeof employee.dateOfWedding === "string"
          ? new Date(employee.dateOfWedding)
          : employee.dateOfWedding
        : undefined,
      spouseName: employee?.spouseName || "",
      spouseDOB: employee?.spouseDOB
        ? typeof employee.spouseDOB === "string"
          ? new Date(employee.spouseDOB)
          : employee.spouseDOB
        : undefined,
      childrenDetails: employee?.childrenDetails || "",
      currentProject: employee?.currentProject || "",
    },
  });

  // Type assertion to fix react-hook-form type issues
  const formControl = form.control as any;

  // Get form errors
  const { errors } = useFormState({ control: form.control });

  // Map field names to their respective tabs
  const getFieldTab = (fieldName: string): string => {
    const personalFields = [
      "employeeId",
      "name",
      "email",
      "phoneNumber",
      "gender",
      "dateOfBirth",
      "address",
      "pinCode",
    ];
    const employmentFields = [
      "location",
      "currentProject",
      "position",
      "employmentType",
      "isActive",
    ];
    const familyFields = ["motherName", "fatherName"];
    const bankFields = [
      "bankDetails.accountNumber",
      "bankDetails.accountHolderName",
      "bankDetails.ifscCode",
      "bankDetails.bankName",
    ];

    if (personalFields.includes(fieldName)) return "Personal";
    if (employmentFields.includes(fieldName)) return "Employment";
    if (familyFields.includes(fieldName)) return "Family";
    if (bankFields.includes(fieldName) || fieldName.startsWith("bankDetails."))
      return "Bank Details";
    return "Unknown";
  };

  // Get all errors grouped by tab
  const getErrorsByTab = () => {
    const errorsByTab: Record<
      string,
      Array<{ field: string; message: string }>
    > = {};

    const processErrors = (errorsObj: any, prefix = "") => {
      Object.keys(errorsObj).forEach((key) => {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        const error = errorsObj[key];

        if (error?.message) {
          const tab = getFieldTab(fullKey);
          if (!errorsByTab[tab]) {
            errorsByTab[tab] = [];
          }
          errorsByTab[tab].push({ field: fullKey, message: error.message });
        } else if (error && typeof error === "object" && !error.message) {
          // Nested object (like bankDetails)
          processErrors(error, fullKey);
        }
      });
    };

    processErrors(errors);
    return errorsByTab;
  };

  const errorsByTab = getErrorsByTab();
  const hasErrors = Object.keys(errorsByTab).length > 0;

  React.useEffect(() => {
    if (employee) {
      form.reset({
        employeeId: employee.employeeId,
        name: employee.name,
        email: employee.email || "",
        phoneNumber: employee.phoneNumber,
        bankDetails: employee.bankDetails || {
          accountNumber: "",
          ifscCode: "",
          bankName: "",
          accountHolderName: "",
        },
        location: employee.location,
        position: employee.position,
        department: employee.department || "",
        role: employee.role || "",
        employmentType: employee.employmentType || undefined,
        isActive: employee.isActive ?? true,
        gender: employee.gender || undefined,
        dateOfBirth: employee.dateOfBirth
          ? typeof employee.dateOfBirth === "string"
            ? new Date(employee.dateOfBirth)
            : employee.dateOfBirth
          : undefined,
        address: employee.address || "",
        pinCode: employee.pinCode || "",
        motherName: employee.motherName || "",
        fatherName: employee.fatherName || "",
        dateOfJoining: employee.dateOfJoining
          ? typeof employee.dateOfJoining === "string"
            ? new Date(employee.dateOfJoining)
            : employee.dateOfJoining
          : undefined,
        aadharCardNumber: employee.aadharCardNumber || "",
        panCard: employee.panCard || "",
        pfUANNumber: employee.pfUANNumber || "",
        pfNominee: employee.pfNominee || "",
        esiNumber: employee.esiNumber || "",
        esiNominee: employee.esiNominee || "",
        reportingManager: employee.reportingManager || "",
        highestQualification: employee.highestQualification || "",
        specialization: employee.specialization || "",
        yearsInSpecialization: employee.yearsInSpecialization || "",
        yearsOfExperience: employee.yearsOfExperience || "",
        universityName: employee.universityName || "",
        references: employee.references || "",
        maritalStatus: employee.maritalStatus || undefined,
        dateOfWedding: employee.dateOfWedding
          ? typeof employee.dateOfWedding === "string"
            ? new Date(employee.dateOfWedding)
            : employee.dateOfWedding
          : undefined,
        spouseName: employee.spouseName || "",
        spouseDOB: employee.spouseDOB
          ? typeof employee.spouseDOB === "string"
            ? new Date(employee.spouseDOB)
            : employee.spouseDOB
          : undefined,
        childrenDetails: employee.childrenDetails || "",
        currentProject: employee.currentProject || "",
      });
    } else {
      form.reset({
        employeeId: "",
        name: "",
        email: "",
        phoneNumber: "",
        bankDetails: {
          accountNumber: "",
          ifscCode: "",
          bankName: "",
          accountHolderName: "",
        },
        location: "",
        position: "",
        department: "",
        role: "",
        employmentType: undefined,
        isActive: true,
        gender: undefined,
        dateOfBirth: undefined,
        address: "",
        pinCode: "",
        motherName: "",
        fatherName: "",
        dateOfJoining: undefined,
        aadharCardNumber: "",
        panCard: "",
        pfUANNumber: "",
        pfNominee: "",
        esiNumber: "",
        esiNominee: "",
        reportingManager: "",
        highestQualification: "",
        specialization: "",
        yearsInSpecialization: "",
        yearsOfExperience: "",
        universityName: "",
        references: "",
        maritalStatus: undefined,
        dateOfWedding: undefined,
        spouseName: "",
        spouseDOB: undefined,
        childrenDetails: "",
        currentProject: "",
      });
    }
  }, [employee, form]);

  const onSubmit = async (values: EmployeeFormValues) => {
    setIsSubmitting(true);
    try {
      const url = employee
        ? `/api/hr/employees/${employee._id}`
        : "/api/hr/employees";
      const method = employee ? "PUT" : "POST";

      // Format all date fields to ISO string if they're Date objects
      const formatDate = (
        date: Date | string | undefined
      ): string | undefined => {
        if (!date) return undefined;
        return date instanceof Date ? date.toISOString() : date;
      };

      const payload = {
        ...values,
        dateOfBirth: formatDate(values.dateOfBirth),
        dateOfJoining: formatDate(values.dateOfJoining),
        dateOfWedding: formatDate(values.dateOfWedding),
        spouseDOB: formatDate(values.spouseDOB),
      };

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to save employee");
      }

      toast.success(
        employee
          ? "Employee updated successfully"
          : "Employee created successfully"
      );
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save employee"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <LocationManagerSheet
        open={locationSheetOpen}
        onOpenChange={setLocationSheetOpen}
        onUpdate={fetchLists}
      />
      <ProjectManagerSheet
        open={projectSheetOpen}
        onOpenChange={setProjectSheetOpen}
        onUpdate={fetchLists}
      />
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-2xl flex flex-col">
          <SheetHeader className="border-b">
            <SheetTitle>
              {employee ? "Edit Employee" : "Add New Employee"}
            </SheetTitle>
            <SheetDescription>
              {employee
                ? "Update employee information below."
                : "Fill in the details to add a new employee."}
            </SheetDescription>
          </SheetHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit as any, (errors) => {
                // Handle validation errors - show toast
                const errorsByTab = getErrorsByTab();
                if (Object.keys(errorsByTab).length > 0) {
                  const errorMessages = Object.entries(errorsByTab)
                    .map(([tab, tabErrors]) => {
                      const errors = tabErrors.map((e) => e.message).join(", ");
                      return `${tab}: ${errors}`;
                    })
                    .join(" | ");

                  toast.error(
                    `Please fix the following errors: ${errorMessages}`,
                    {
                      duration: 6000,
                    }
                  );
                }
              })}
              className="flex flex-col flex-1 min-h-0"
              id="employee-form"
            >
              <ScrollArea className="flex-1 min-h-0 px-4">
                <Tabs
                  defaultValue="personal"
                  className="w-full flex-col overflow-hidden"
                >
                  <TabsList className="grid w-full grid-cols-6">
                    <TabsTrigger value="personal">Personal</TabsTrigger>
                    <TabsTrigger value="employment">Employment</TabsTrigger>
                    <TabsTrigger value="family">Family</TabsTrigger>
                    <TabsTrigger value="education">Education</TabsTrigger>
                    <TabsTrigger value="references">References</TabsTrigger>
                    <TabsTrigger value="bank">Bank Details</TabsTrigger>
                  </TabsList>

                  <TabsContent value="personal" className="space-y-4 mt-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="employeeId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Employee ID *</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="EMP001"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name *</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="John Doe"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email ID *</FormLabel>
                            <FormControl>
                              <Input
                                type="email"
                                placeholder="john.doe@example.com"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="phoneNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone Number *</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="+1234567890"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="gender"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Gender</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              value={field.value}
                              disabled={isSubmitting}
                            >
                              <FormControl className="w-full">
                                <SelectTrigger>
                                  <SelectValue placeholder="Select gender" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="w-full">
                                <SelectItem value="Male">Male</SelectItem>
                                <SelectItem value="Female">Female</SelectItem>
                                <SelectItem value="Other">Other</SelectItem>
                                <SelectItem value="Prefer not to say">
                                  Prefer not to say
                                </SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="dateOfBirth"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Date of Birth</FormLabel>
                            <Popover>
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    className="w-full justify-start text-left font-normal"
                                    disabled={isSubmitting}
                                  >
                                    {field.value ? (
                                      format(
                                        field.value instanceof Date
                                          ? field.value
                                          : new Date(field.value),
                                        "PPP"
                                      )
                                    ) : (
                                      <span className="text-muted-foreground">
                                        Pick a date
                                      </span>
                                    )}
                                    <CalendarIcon className="ml-auto size-4 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent
                                className="w-auto p-0"
                                align="start"
                              >
                                <Calendar
                                  mode="single"
                                  selected={
                                    field.value instanceof Date
                                      ? field.value
                                      : field.value
                                        ? new Date(field.value)
                                        : undefined
                                  }
                                  onSelect={field.onChange}
                                  disabled={(date) =>
                                    date > new Date() ||
                                    date < new Date("1900-01-01")
                                  }
                                  initialFocus
                                />
                              </PopoverContent>
                            </Popover>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={formControl}
                      name="address"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Address</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Street address, City, State"
                              {...field}
                              disabled={isSubmitting}
                              rows={3}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="pinCode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Pin Code</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="123456"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="isActive"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Active Status</FormLabel>
                            <FormControl>
                              <div className="flex h-10 items-center">
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  disabled={isSubmitting}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="employment" className="space-y-4 mt-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="employmentType"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Employment Type</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              value={field.value}
                              disabled={isSubmitting}
                            >
                              <FormControl className="w-full">
                                <SelectTrigger>
                                  <SelectValue placeholder="Select employment type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="Permanent">
                                  Permanent
                                </SelectItem>
                                <SelectItem value="Contract">Contract</SelectItem>
                                <SelectItem value="Intern">Intern</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="location"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Location *</FormLabel>
                            <Select
                              onValueChange={(value) => {
                                if (value === "__add_new__") {
                                  setLocationSheetOpen(true);
                                  return;
                                }
                                field.onChange(value);
                              }}
                              value={field.value}
                              disabled={isSubmitting}
                            >
                              <FormControl className="w-full">
                                <SelectTrigger>
                                  <SelectValue placeholder="Select location" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="max-h-[200px]">
                                <SelectItem
                                  value="__add_new__"
                                  className="font-semibold text-primary sticky top-0 bg-background z-10 border-b"
                                >
                                  <div className="flex items-center gap-2">
                                    <Plus className="h-4 w-4" />
                                    Add / Edit Location
                                  </div>
                                </SelectItem>
                                {locations.map((loc) => (
                                  <SelectItem key={loc._id} value={loc.name}>
                                    {loc.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="currentProject"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Current Project</FormLabel>
                            <Select
                              onValueChange={(value) => {
                                if (value === "__add_new__") {
                                  setProjectSheetOpen(true);
                                  return;
                                }
                                field.onChange(value);
                              }}
                              value={field.value}
                              disabled={isSubmitting}
                            >
                              <FormControl className="w-full">
                                <SelectTrigger>
                                  <SelectValue placeholder="Select project" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="max-h-[200px]">
                                <SelectItem
                                  value="__add_new__"
                                  className="font-semibold text-primary sticky top-0 bg-background z-10 border-b"
                                >
                                  <div className="flex items-center gap-2">
                                    <Plus className="h-4 w-4" />
                                    Add / Edit Project
                                  </div>
                                </SelectItem>
                                {projects.map((proj) => (
                                  <SelectItem key={proj._id} value={proj.name}>
                                    {proj.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="position"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Position</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Software Engineer"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4">
                      <FormField
                        control={formControl}
                        name="department"
                        render={({ field }) => {
                          const selectedDepartment = field.value;
                          const availableRoles = selectedDepartment
                            ? getRolesByDepartment(selectedDepartment)
                            : [];

                          return (
                            <FormItem>
                              <FormLabel>Department</FormLabel>
                              <Select
                                onValueChange={(value) => {
                                  field.onChange(value);
                                  // Reset role when department changes
                                  form.setValue("role", "");
                                }}
                                value={field.value}
                                disabled={isSubmitting}
                              >
                                <FormControl className="w-full">
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select department" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {departmentsConfig.map((dept) => (
                                    <SelectItem key={dept.id} value={dept.id}>
                                      {dept.icon} {dept.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />
                      <FormField
                        control={formControl}
                        name="role"
                        render={({ field }) => {
                          const selectedDepartment = form.watch("department");
                          const availableRoles = selectedDepartment
                            ? getRolesByDepartment(selectedDepartment)
                            : [];

                          return (
                            <FormItem>
                              <FormLabel>Role</FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                value={field.value}
                                disabled={isSubmitting || !selectedDepartment}
                              >
                                <FormControl className="w-full">
                                  <SelectTrigger>
                                    <SelectValue
                                      placeholder={
                                        !selectedDepartment
                                          ? "Select department first"
                                          : "Select role"
                                      }
                                    />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {availableRoles.map((role, index) => (
                                    <SelectItem
                                      key={`${role.level}-${index}`}
                                      value={role.positionTitle}
                                    >
                                      {role.level} - {role.positionTitle}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="dateOfJoining"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Date of Joining</FormLabel>
                            <Popover>
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    className="w-full justify-start text-left font-normal"
                                    disabled={isSubmitting}
                                  >
                                    {field.value ? (
                                      format(
                                        field.value instanceof Date
                                          ? field.value
                                          : new Date(field.value),
                                        "PPP"
                                      )
                                    ) : (
                                      <span className="text-muted-foreground">
                                        Pick a date
                                      </span>
                                    )}
                                    <CalendarIcon className="ml-auto size-4 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent
                                className="w-auto p-0"
                                align="start"
                              >
                                <Calendar
                                  mode="single"
                                  selected={
                                    field.value
                                      ? field.value instanceof Date
                                        ? field.value
                                        : new Date(field.value)
                                      : undefined
                                  }
                                  onSelect={field.onChange}
                                />
                              </PopoverContent>
                            </Popover>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="reportingManager"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Reporting Manager</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              value={field.value}
                              disabled={isSubmitting}
                            >
                              <FormControl className="w-full">
                                <SelectTrigger>
                                  <SelectValue placeholder="Select reporting manager" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {employees
                                  .filter((emp) => emp._id !== employee?._id)
                                  .map((emp) => (
                                    <SelectItem key={emp._id} value={emp._id}>
                                      {emp.employeeId} - {emp.name}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="aadharCardNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Aadhar Card Number</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="XXXX XXXX XXXX"
                                maxLength={14}
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="panCard"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>PAN Card</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="ABCDE1234F"
                                maxLength={10}
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="pfUANNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>PF UAN Number</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="UAN Number"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="pfNominee"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>PF Nominee</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="PF Nominee Name"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="esiNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>ESI Number</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="ESI Number"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="esiNominee"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>ESI Nominee</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="ESI Nominee Name"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="family" className="space-y-4 mt-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="motherName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mother's Name</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Mother's full name"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="fatherName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Father's Name</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Father's full name"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="maritalStatus"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Marital Status</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              value={field.value}
                              disabled={isSubmitting}
                            >
                              <FormControl className="w-full">
                                <SelectTrigger>
                                  <SelectValue placeholder="Select marital status" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="Single">Single</SelectItem>
                                <SelectItem value="Married">Married</SelectItem>
                                <SelectItem value="Divorced">Divorced</SelectItem>
                                <SelectItem value="Widowed">Widowed</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="dateOfWedding"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Date of Wedding</FormLabel>
                            <Popover>
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    className="w-full justify-start text-left font-normal"
                                    disabled={isSubmitting}
                                  >
                                    {field.value ? (
                                      format(
                                        field.value instanceof Date
                                          ? field.value
                                          : new Date(field.value),
                                        "PPP"
                                      )
                                    ) : (
                                      <span className="text-muted-foreground">
                                        Pick a date
                                      </span>
                                    )}
                                    <CalendarIcon className="ml-auto size-4 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent
                                className="w-auto p-0"
                                align="start"
                              >
                                <Calendar
                                  mode="single"
                                  selected={
                                    field.value
                                      ? field.value instanceof Date
                                        ? field.value
                                        : new Date(field.value)
                                      : undefined
                                  }
                                  onSelect={field.onChange}
                                />
                              </PopoverContent>
                            </Popover>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="spouseName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Spouse Name</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Spouse full name"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="spouseDOB"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Spouse Date of Birth</FormLabel>
                            <Popover>
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    className="w-full justify-start text-left font-normal"
                                    disabled={isSubmitting}
                                  >
                                    {field.value ? (
                                      format(
                                        field.value instanceof Date
                                          ? field.value
                                          : new Date(field.value),
                                        "PPP"
                                      )
                                    ) : (
                                      <span className="text-muted-foreground">
                                        Pick a date
                                      </span>
                                    )}
                                    <CalendarIcon className="ml-auto size-4 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent
                                className="w-auto p-0"
                                align="start"
                              >
                                <Calendar
                                  mode="single"
                                  selected={
                                    field.value
                                      ? field.value instanceof Date
                                        ? field.value
                                        : new Date(field.value)
                                      : undefined
                                  }
                                  onSelect={field.onChange}
                                />
                              </PopoverContent>
                            </Popover>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={formControl}
                      name="childrenDetails"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Children Details</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Enter children details (names, ages, etc.)"
                              {...field}
                              disabled={isSubmitting}
                              rows={3}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </TabsContent>

                  <TabsContent value="education" className="space-y-4 mt-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="highestQualification"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Highest Qualification</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="e.g., B.Tech, MBA, Ph.D."
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="specialization"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Specialization</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="e.g., Computer Science, Finance"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={formControl}
                        name="yearsInSpecialization"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Years in Specialization</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="e.g., 5"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="yearsOfExperience"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Years of Experience</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="e.g., 10"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={formControl}
                      name="universityName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>University Name</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="University/College name"
                              {...field}
                              disabled={isSubmitting}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </TabsContent>

                  <TabsContent value="references" className="space-y-4 mt-4">
                    <FormField
                      control={formControl}
                      name="references"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>References</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Enter reference details (name, contact, relationship, etc.)"
                              {...field}
                              disabled={isSubmitting}
                              rows={6}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </TabsContent>

                  <TabsContent value="bank" className="space-y-4 mt-4">
                    <div className="grid grid-cols-1 gap-4">
                      <FormField
                        control={formControl}
                        name="bankDetails.accountNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Account Number *</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="1234567890"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={formControl}
                        name="bankDetails.accountHolderName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Account Holder Name *</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="John Doe"
                                {...field}
                                disabled={isSubmitting}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={formControl}
                          name="bankDetails.ifscCode"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>IFSC Code *</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="SBIN0001234"
                                  {...field}
                                  disabled={isSubmitting}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={formControl}
                          name="bankDetails.bankName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Bank Name *</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="State Bank of India"
                                  {...field}
                                  disabled={isSubmitting}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              </ScrollArea>
              <SheetFooter className="border-t">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting
                    ? "Saving..."
                    : employee
                      ? "Update Employee"
                      : "Create Employee"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isSubmitting}
                >
                  Close
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>
    </>
  );
}
