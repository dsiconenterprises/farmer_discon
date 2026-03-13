"use client";

import { useEffect, useMemo, useState } from "react";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Download, Search, Pencil } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { generateInvoicePDF } from "@/components/inventory/invoice-pdf";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type InvoiceItem = {
  description: string;
  quantity: number;
  rate: number;
  sgst: number;
  cgst: number;
  cess: number;
  productId?: string;
  productName?: string;
};

type Invoice = {
  _id: string;
  number: string;
  invoiceDate: string;
  dueDate: string;
  billTo: {
    name: string;
    company: string;
    gstin: string;
    address: string;
    city: string;
    state: string;
  };
  items: InvoiceItem[];
  totals?: { grandTotal?: number; subtotal?: number };
  notes: string;
  terms: string;
};

const emptyItem = (): InvoiceItem => ({
  description: "",
  quantity: 1,
  rate: 0,
  sgst: 0,
  cgst: 0,
  cess: 0,
});

const createInvoiceNumber = () => {
  const stamp = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `INV-${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(
    stamp.getDate()
  )}${pad(stamp.getHours())}${pad(stamp.getMinutes())}`;
};

const InvoicesPage = () => {
  const [data, setData] = useState<Invoice[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [companyInfo, setCompanyInfo] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const [form, setForm] = useState<Invoice>({
    _id: "",
    number: createInvoiceNumber(),
    invoiceDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date().toISOString().slice(0, 10),
    billTo: {
      name: "",
      company: "",
      gstin: "",
      address: "",
      city: "",
      state: "",
    },
    items: [emptyItem()],
    notes: "",
    terms: "",
  });

  const totals = useMemo(() => {
    const subtotal = form.items.reduce(
      (sum, item) => sum + item.quantity * item.rate,
      0
    );
    const sgst = form.items.reduce(
      (sum, item) => sum + (item.quantity * item.rate * item.sgst) / 100,
      0
    );
    const cgst = form.items.reduce(
      (sum, item) => sum + (item.quantity * item.rate * item.cgst) / 100,
      0
    );
    const cess = form.items.reduce(
      (sum, item) => sum + (item.quantity * item.rate * item.cess) / 100,
      0
    );
    return {
      subtotal,
      sgst,
      cgst,
      cess,
      total: subtotal + sgst + cgst + cess,
    };
  }, [form.items]);

  const resetForm = () => {
    setForm({
      _id: "",
      number: createInvoiceNumber(),
      invoiceDate: new Date().toISOString().slice(0, 10),
      dueDate: new Date().toISOString().slice(0, 10),
      billTo: {
        name: "",
        company: "",
        gstin: "",
        address: "",
        city: "",
        state: "",
      },
      items: [emptyItem()],
      notes: "",
      terms: "",
    });
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch("/api/inventory/products?limit=1000");
      if (!res.ok) throw new Error("Failed to fetch products");
      const data = await res.json();
      const available = (data.data || []).filter((p: any) => {
        const stock = Array.isArray(p.stock)
          ? p.stock.reduce((s: number, w: any) => s + (w.quantity || 0), 0)
          : 0;
        return stock > 1;
      });
      setProducts(available);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
      });
      if (search) params.set("search", search);
      const res = await fetch(`/api/inventory/invoices?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch invoices");
      const data = await res.json();
      setData(data.data || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (error) {
      toast.error("Failed to load invoices");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCompanyInfo();
  }, []);

  const fetchCompanyInfo = async () => {
    try {
      const res = await fetch("/api/company/info");
      if (res.ok) {
        const data = await res.json();
        setCompanyInfo(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch company info:", error);
    }
  };

  const loadSampleData = () => {
    setForm({
      _id: "",
      number: createInvoiceNumber(),
      invoiceDate: new Date().toISOString().slice(0, 10),
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      billTo: {
        name: "John Doe",
        company: "Acme Corporation",
        gstin: "29AABCU9603R1ZX",
        address: "123 Business Street, Tech Park",
        city: "Mumbai",
        state: "Maharashtra",
      },
      items: [
        {
          description: "Brochure Design",
          quantity: 2,
          rate: 100,
          sgst: 6,
          cgst: 6,
          cess: 0,
        },
        {
          description: "Website Development",
          quantity: 1,
          rate: 5000,
          sgst: 9,
          cgst: 9,
          cess: 0,
        },
      ],
      notes: "It was great doing business with you.",
      terms: "Please make the payment by the due date.",
    });
    toast.success("Sample data loaded");
  };

  useEffect(() => {
    fetchInvoices();
  }, [page, search]);

  const handleSearch = () => {
    setSearch(searchInput);
    setPage(1);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const handleItemChange = (
    index: number,
    key: keyof InvoiceItem,
    value: string
  ) => {
    const next = [...form.items];
    (next[index] as any)[key] =
      key === "description" || key === "productName"
        ? value
        : Number.isNaN(Number(value))
        ? 0
        : Number(value);
    setForm((f) => ({ ...f, items: next }));
  };

  const addItem = () =>
    setForm((f) => ({ ...f, items: [...f.items, emptyItem()] }));

  const removeItem = (index: number) => {
    setForm((f) => ({
      ...f,
      items: f.items.length === 1 ? f.items : f.items.filter((_, i) => i !== index),
    }));
  };

  const saveInvoice = async () => {
    if (!form.billTo.company || form.items.some((it) => !it.description)) {
      toast.error("Please add a company name and describe all line items.");
      return;
    }
    try {
      const payload = {
        number: form.number,
        invoiceDate: form.invoiceDate,
        dueDate: form.dueDate,
        billTo: form.billTo,
        items: form.items.map((it) => ({
          ...it,
          quantity: Number(it.quantity) || 0,
          rate: Number(it.rate) || 0,
          sgst: Number(it.sgst) || 0,
          cgst: Number(it.cgst) || 0,
          cess: Number(it.cess) || 0,
        })),
        notes: form.notes,
        terms: form.terms,
      };
      const res = await fetch("/api/inventory/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create invoice");
      }
      toast.success("Invoice created");
      setOpen(false);
      resetForm();
      fetchInvoices();
    } catch (error: any) {
      toast.error(error.message || "Failed to create invoice");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this invoice?")) return;
    try {
      const res = await fetch(`/api/inventory/invoices?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      toast.success("Invoice deleted");
      fetchInvoices();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete");
    }
  };

  const handleAddInvoice = () => {
    resetForm();
    setOpen(true);
  };

  const handleDownloadPDF = async (invoice: Invoice) => {
    try {
      // Fetch company info before generating PDF
      let companyInfo = null;
      try {
        const companyResponse = await fetch("/api/company/info");
        if (companyResponse.ok) {
          const companyData = await companyResponse.json();
          companyInfo = companyData.data;
        }
      } catch (error) {
        console.warn("Failed to fetch company info:", error);
      }

      await generateInvoicePDF(invoice, companyInfo || undefined);
      toast.success("Invoice PDF generated successfully");
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Failed to generate PDF");
    }
  };

  const columns: ColumnDef<Invoice>[] = [
    {
      id: "sno",
      header: "S.No",
      cell: ({ row, table }) => {
        const pageIndex = (table.getState().pagination.pageIndex || 0);
        const pageSize = table.getState().pagination.pageSize || 10;
        return pageIndex * pageSize + table.getRowModel().rows.indexOf(row) + 1;
      },
    },
    {
      accessorKey: "number",
      header: "Number",
    },
    {
      id: "client",
      header: "Client",
      cell: ({ row }) => (
        <div>
          <div>{row.original.billTo?.company || "-"}</div>
          <div className="text-xs text-muted-foreground">
            {row.original.billTo?.name || ""}
          </div>
        </div>
      ),
    },
    {
      id: "dates",
      header: "Dates",
      cell: ({ row }) => (
        <div className="text-sm text-muted-foreground">
          {row.original.invoiceDate} → {row.original.dueDate}
        </div>
      ),
    },
    {
      id: "items",
      header: "Items",
      cell: ({ row }) => (
        <Badge variant="outline">{row.original.items?.length || 0} items</Badge>
      ),
    },
    {
      id: "total",
      header: "Total",
      cell: ({ row }) => (
        <span className="font-semibold">
          ₹{row.original.totals?.grandTotal?.toFixed(2) || "0.00"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handleDelete(row.original._id);
            }}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadPDF(row.original);
            }}
          >
            <Download className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="space-y-3 w-full h-full py-3">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent className="w-full sm:max-w-5xl overflow-y-auto flex flex-col">
            <SheetHeader className="border-b pb-4">
              <div className="flex items-center justify-between">
                <SheetTitle className="text-2xl">TAX INVOICE</SheetTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadSampleData}
                  className="text-xs"
                >
                  Load Sample Data
                </Button>
              </div>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-6 py-6">
              <div className="space-y-6">
                {/* Top Section: Company Info (Left) and Invoice Details (Right) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Company Info */}
                  <Card className="p-4">
                    <Label className="text-sm font-semibold mb-3 block">Your Company</Label>
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Name: </span>
                        <span className="font-medium">{companyInfo?.companyName || "Your Name"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">GSTIN: </span>
                        <span className="font-medium">{companyInfo?.gstNumber || "Company's GSTIN"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Address: </span>
                        <span className="font-medium">{companyInfo?.address || "Company's Address"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">City, State: </span>
                        <span className="font-medium">{companyInfo?.city || "City"}, {companyInfo?.state || "State"}, India</span>
                      </div>
                    </div>
                  </Card>

                  {/* Right: Invoice Details */}
                  <Card className="p-4">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Label className="text-sm font-semibold w-24">Invoice#</Label>
                        <Input
                          value={form.number}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, number: e.target.value }))
                          }
                          className="flex-1"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Label className="text-sm font-semibold w-24">Invoice Date</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className="flex-1 justify-start text-left font-normal"
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {form.invoiceDate ? (
                                format(new Date(form.invoiceDate), "MMM dd, yyyy")
                              ) : (
                                <span>Pick a date</span>
                              )}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar
                              mode="single"
                              selected={form.invoiceDate ? new Date(form.invoiceDate) : undefined}
                              onSelect={(date) =>
                                setForm((f) => ({
                                  ...f,
                                  invoiceDate: date ? date.toISOString().slice(0, 10) : f.invoiceDate,
                                }))
                              }
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <div className="flex items-center gap-2">
                        <Label className="text-sm font-semibold w-24">Due Date</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className="flex-1 justify-start text-left font-normal"
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {form.dueDate ? (
                                format(new Date(form.dueDate), "MMM dd, yyyy")
                              ) : (
                                <span>Pick a date</span>
                              )}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar
                              mode="single"
                              selected={form.dueDate ? new Date(form.dueDate) : undefined}
                              onSelect={(date) =>
                                setForm((f) => ({
                                  ...f,
                                  dueDate: date ? date.toISOString().slice(0, 10) : f.dueDate,
                                }))
                              }
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Bill To Section */}
                <Card className="p-4">
                  <Label className="text-sm font-semibold mb-3 block">Bill To:</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Company</Label>
                      <Input
                        value={form.billTo.company}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            billTo: { ...f.billTo, company: e.target.value },
                          }))
                        }
                        placeholder="Your Client's Company"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">GSTIN</Label>
                      <Input
                        value={form.billTo.gstin}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            billTo: { ...f.billTo, gstin: e.target.value },
                          }))
                        }
                        placeholder="Client's GSTIN"
                      />
                    </div>
                    <div className="space-y-1 md:col-span-2">
                      <Label className="text-xs">Address</Label>
                      <Input
                        value={form.billTo.address}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            billTo: { ...f.billTo, address: e.target.value },
                          }))
                        }
                        placeholder="Client's Address"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">City</Label>
                      <Input
                        value={form.billTo.city}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            billTo: { ...f.billTo, city: e.target.value },
                          }))
                        }
                        placeholder="City"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">State</Label>
                      <Input
                        value={form.billTo.state}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            billTo: { ...f.billTo, state: e.target.value },
                          }))
                        }
                        placeholder="State"
                      />
                    </div>
                  </div>
                </Card>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Invoice Number</Label>
                    <Input
                      value={form.number}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, number: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Invoice Date</Label>
                    <Input
                      type="date"
                      value={form.invoiceDate}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, invoiceDate: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Due Date</Label>
                    <Input
                      type="date"
                      value={form.dueDate}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, dueDate: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Bill To Company</Label>
                    <Input
                      value={form.billTo.company}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          billTo: { ...f.billTo, company: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Bill To Name</Label>
                    <Input
                      value={form.billTo.name}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          billTo: { ...f.billTo, name: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>GSTIN</Label>
                    <Input
                      value={form.billTo.gstin}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          billTo: { ...f.billTo, gstin: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1 md:col-span-2">
                    <Label>Address</Label>
                    <Input
                      value={form.billTo.address}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          billTo: { ...f.billTo, address: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>City</Label>
                    <Input
                      value={form.billTo.city}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          billTo: { ...f.billTo, city: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>State</Label>
                    <Input
                      value={form.billTo.state}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          billTo: { ...f.billTo, state: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">Line Items</Label>
                    <Button size="sm" variant="outline" onClick={addItem}>
                      <Plus className="h-4 w-4 mr-1" />
                      Add Line Item
                    </Button>
                  </div>
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-black text-white">
                          <TableHead className="text-white">Item Description</TableHead>
                          <TableHead className="text-white text-center">Qty</TableHead>
                          <TableHead className="text-white text-center">Rate</TableHead>
                          <TableHead className="text-white text-center">SGST</TableHead>
                          <TableHead className="text-white text-center">CGST</TableHead>
                          <TableHead className="text-white text-center">Cess</TableHead>
                          <TableHead className="text-white text-right">Amount</TableHead>
                          <TableHead className="text-white w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {form.items.map((item, idx) => {
                          const amount = item.quantity * item.rate;
                          const sgstAmount = (amount * item.sgst) / 100;
                          const cgstAmount = (amount * item.cgst) / 100;
                          const cessAmount = (amount * item.cess) / 100;
                          const itemTotal = amount + sgstAmount + cgstAmount + cessAmount;
                          return (
                            <TableRow key={idx}>
                              <TableCell>
                                <div className="space-y-1">
                                  <Select
                                    value={item.productId || ""}
                                    onValueChange={(val) => {
                                      const prod = products.find(
                                        (p) => p._id.toString() === val
                                      );
                                      const next = [...form.items];
                                      next[idx] = {
                                        ...next[idx],
                                        productId: val,
                                        productName: prod?.itemName || "",
                                        description:
                                          prod?.itemName || next[idx].description,
                                        rate: prod?.price || next[idx].rate,
                                        sgst:
                                          prod?.gstRate !== undefined
                                            ? Number(prod.gstRate) / 2
                                            : next[idx].sgst,
                                        cgst:
                                          prod?.gstRate !== undefined
                                            ? Number(prod.gstRate) / 2
                                            : next[idx].cgst,
                                      };
                                      setForm((f) => ({ ...f, items: next }));
                                    }}
                                  >
                                    <SelectTrigger className="w-full h-8">
                                      <SelectValue placeholder="Select product" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {products.map((p) => (
                                        <SelectItem
                                          key={p._id}
                                          value={p._id.toString()}
                                        >
                                          {p.itemName} {p.sku ? `(${p.sku})` : ""}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                  <Input
                                    value={item.description}
                                    onChange={(e) =>
                                      handleItemChange(
                                        idx,
                                        "description",
                                        e.target.value
                                      )
                                    }
                                    placeholder="Enter item name/description"
                                    className="h-8"
                                  />
                                  <Input
                                    placeholder="HSN/SAC"
                                    className="h-7 text-xs"
                                  />
                                </div>
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  min="1"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "quantity",
                                      e.target.value
                                    )
                                  }
                                  className="w-16 h-8 text-center"
                                />
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  min="0"
                                  value={item.rate}
                                  onChange={(e) =>
                                    handleItemChange(idx, "rate", e.target.value)
                                  }
                                  className="w-20 h-8"
                                />
                              </TableCell>
                              <TableCell>
                                <div className="space-y-1">
                                  <Input
                                    type="number"
                                    min="0"
                                    value={item.sgst}
                                    onChange={(e) =>
                                      handleItemChange(idx, "sgst", e.target.value)
                                    }
                                    className="w-16 h-7 text-center text-xs"
                                    placeholder="%"
                                  />
                                  <div className="text-xs text-muted-foreground text-center">
                                    ₹{sgstAmount.toFixed(2)}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="space-y-1">
                                  <Input
                                    type="number"
                                    min="0"
                                    value={item.cgst}
                                    onChange={(e) =>
                                      handleItemChange(idx, "cgst", e.target.value)
                                    }
                                    className="w-16 h-7 text-center text-xs"
                                    placeholder="%"
                                  />
                                  <div className="text-xs text-muted-foreground text-center">
                                    ₹{cgstAmount.toFixed(2)}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="space-y-1">
                                  <Input
                                    type="number"
                                    min="0"
                                    value={item.cess}
                                    onChange={(e) =>
                                      handleItemChange(idx, "cess", e.target.value)
                                    }
                                    className="w-16 h-7 text-center text-xs"
                                    placeholder="%"
                                  />
                                  <div className="text-xs text-muted-foreground text-center">
                                    ₹{cessAmount.toFixed(2)}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                ₹{itemTotal.toFixed(2)}
                              </TableCell>
                              <TableCell>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => removeItem(idx)}
                                  disabled={form.items.length === 1}
                                  className="h-8 w-8"
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Bottom Section: Notes/Terms (Left) and Totals (Right) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Notes and Terms */}
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold">Notes</Label>
                      <Textarea
                        value={form.notes}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, notes: e.target.value }))
                        }
                        placeholder="It was great doing business with you."
                        className="min-h-20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold">Terms & Conditions</Label>
                      <Textarea
                        value={form.terms}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, terms: e.target.value }))
                        }
                        placeholder="Please make the payment by the due date."
                        className="min-h-20"
                      />
                    </div>
                  </div>

                  {/* Right: Totals */}
                  <Card className="p-4 bg-muted/30">
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Sub Total</span>
                        <span>₹{totals.subtotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>SGST ({totals.sgst > 0 ? ((totals.sgst / totals.subtotal) * 100).toFixed(1) : 0}%)</span>
                        <span>₹{totals.sgst.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>CGST ({totals.cgst > 0 ? ((totals.cgst / totals.subtotal) * 100).toFixed(1) : 0}%)</span>
                        <span>₹{totals.cgst.toFixed(2)}</span>
                      </div>
                      <div className="border-t pt-2 mt-2">
                        <div className="flex justify-between font-bold text-lg">
                          <span>TOTAL</span>
                          <span>₹ {totals.total.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>
              </div>
            </div>
            <SheetFooter className="border-t pt-4 mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOpen(false);
                  resetForm();
                }}
              >
                Cancel
              </Button>
              <Button type="button" onClick={saveInvoice}>
                Save Invoice
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          customSearch={
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by number or client..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="pl-8 w-full"
                />
              </div>
              <Button size="sm" onClick={handleSearch}>
                Search
              </Button>
              {search && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    setPage(1);
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          }
          rightActions={
            <Button onClick={handleAddInvoice}>
              <Plus className="mr-2 h-4 w-4" />
              Create
            </Button>
          }
        />

        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};

export default InvoicesPage;

