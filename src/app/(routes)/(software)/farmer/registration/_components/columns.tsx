"use client";

import { ColumnDef } from "@tanstack/react-table";
import { FarmerFormValues } from "./schema";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, MoreHorizontal, Pencil, Trash } from "lucide-react";
import { format } from "date-fns";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const getColumns = ({
    onEdit,
    onDelete,
}: {
    onEdit: (farmer: FarmerFormValues) => void;
    onDelete: (farmer: FarmerFormValues) => void;
}): ColumnDef<FarmerFormValues>[] => [
        {
            accessorKey: "name",
            header: ({ column }) => {
                return (
                    <Button
                        variant="ghost"
                        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
                    >
                        Name
                        <ArrowUpDown className="ml-2 h-4 w-4" />
                    </Button>
                );
            },
        },
        {
            accessorKey: "fatherName",
            header: "Father Name",
        },
        {
            accessorKey: "designation",
            header: "Designation",
        },
        {
            accessorKey: "village",
            header: "Village",
        },
        {
            accessorKey: "mobileNumber",
            header: "Mobile Number",
        },
        {
            accessorKey: "dateOfMembership",
            header: "Date of Membership",
            cell: ({ row }) => {
                const date = row.getValue("dateOfMembership") as Date;
                return date ? format(date, "PPP") : "-";
            },
        },
        {
            id: "actions",
            cell: ({ row }) => {
                const farmer = row.original;

                return (
                    <div onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                    <span className="sr-only">Open menu</span>
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuItem onClick={() => onEdit(farmer)}>
                                    <Pencil className="mr-2 h-4 w-4" />
                                    Edit
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => onDelete(farmer)} className="text-red-600">
                                    <Trash className="mr-2 h-4 w-4" />
                                    Delete
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                );
            },
        },
    ];
