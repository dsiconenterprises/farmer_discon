import React from "react";
import { FarmerFormValues } from "./schema";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, Calendar, Package } from "lucide-react";

interface FarmerDetailsProps {
    data: FarmerFormValues & { purchases?: any[] };
}

export function FarmerDetails({ data }: FarmerDetailsProps) {
    return (
        <div className="flex flex-col gap-6 p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <DetailItem label="Name" value={data.name} />
                <DetailItem label="Father Name" value={data.fatherName} />
                <DetailItem label="Designation" value={data.designation} />
                <DetailItem label="DIN No." value={data.dinNo || "-"} />
                <DetailItem label="Village" value={data.village} />

                <DetailItem
                    label="Date of Birth"
                    value={data.dateOfBirth ? format(new Date(data.dateOfBirth), "PPP") : "-"}
                />
                <DetailItem
                    label="Date of Membership"
                    value={data.dateOfMembership ? format(new Date(data.dateOfMembership), "PPP") : "-"}
                />

                <DetailItem label="Caste" value={data.caste} />
                <DetailItem label="Gender" value={data.gender} />

                <DetailItem label="Aadhar Card" value={data.aadharCard || "-"} />
                <DetailItem label="Pan Card" value={data.panCard || "-"} />

                <DetailItem label="Mobile Number" value={data.mobileNumber} />
                <DetailItem label="Land Holding (Ha)" value={data.landHolding?.toString() || "0"} />
                <DetailItem label="Khasra No." value={data.khasraNo} />
                <DetailItem label="State" value={data.state} />

                <div className="col-span-1 md:col-span-2 border-t mt-2 pt-4">
                    <h3 className="text-lg font-semibold text-foreground mb-4">Bank Details</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <DetailItem label="Account Number" value={data.bankDetails?.accountNumber || "-"} />
                        <DetailItem label="IFSC Code" value={data.bankDetails?.ifscCode || "-"} />
                        <DetailItem label="Bank Name" value={data.bankDetails?.bankName || "-"} />
                        <DetailItem label="Account Holder" value={data.bankDetails?.accountHolderName || "-"} />
                    </div>
                </div>
            </div>

            <div className="col-span-1 md:col-span-2 border-t pt-4">
                <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5" /> Purchase History
                </h3>
                {data.purchases && data.purchases.length > 0 ? (
                    <div className="space-y-4">
                        {data.purchases
                            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                            .map((purchase, idx) => (
                                <div key={purchase.transactionId || idx} className="rounded-xl border bg-background overflow-hidden shadow-sm">
                                    <div className="bg-muted/30 p-3 flex justify-between items-center border-b">
                                        <div className="flex flex-col">
                                            <span className="text-xs font-bold text-foreground flex items-center gap-1">
                                                <Calendar className="h-3 w-3" /> {format(new Date(purchase.date), 'MMMM dd, yyyy')}
                                            </span>
                                            <span className="text-[10px] text-muted-foreground font-mono">
                                                {format(new Date(purchase.date), 'hh:mm a')}
                                            </span>
                                        </div>
                                        <Badge className="font-bold bg-primary/10 text-primary border-primary/20">
                                            ₹{purchase.totalAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </Badge>
                                    </div>
                                    <div className="p-3 space-y-3">
                                        {purchase.items?.map((item: any, i: number) => (
                                            <div key={i} className="flex justify-between items-start gap-4">
                                                <div className="flex-1 space-y-1">
                                                    <p className="text-xs font-bold leading-none">{item.productName}</p>
                                                    <div className="flex flex-wrap gap-1">
                                                        <Badge variant="outline" className="text-[9px] h-4 py-0 font-mono text-muted-foreground">
                                                            {item.sku || 'N/A'}
                                                        </Badge>
                                                        <span className="text-[10px] text-muted-foreground whitespace-nowrap">x {item.quantity}</span>
                                                    </div>
                                                    {item.serialNumbers && item.serialNumbers.length > 0 && (
                                                        <div className="pt-1 flex flex-wrap gap-1">
                                                            {item.serialNumbers.map((sn: string) => (
                                                                <span key={sn} className="text-[8px] bg-primary/5 text-primary/80 px-1 rounded font-mono border border-primary/10">
                                                                    {sn}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                    </div>
                ) : (
                    <div className="text-center py-10 bg-muted/20 rounded-xl border border-dashed text-muted-foreground">
                        <Package className="h-8 w-8 mx-auto mb-2 opacity-20" />
                        <p className="text-sm">No transaction history available.</p>
                    </div>
                )}
            </div>
        </div>
    );
}

function DetailItem({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="flex flex-col space-y-1">
            <span className="text-muted-foreground text-xs font-medium uppercase tracking-wider">{label}</span>
            <span className="font-medium text-foreground">{value}</span>
        </div>
    );
}
