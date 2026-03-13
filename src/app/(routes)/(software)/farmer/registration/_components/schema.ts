import { z } from "zod";

export const farmerFormSchema = z.object({
    id: z.string().optional(),
    name: z.string().min(2, { message: "Name must be at least 2 characters." }),
    fatherName: z.string().min(2, { message: "Father's name is required." }),
    designation: z.enum(["Director", "Promoter", "Member"]),
    dinNo: z.string().optional(),
    village: z.string().min(2, { message: "Village is required." }),
    dateOfBirth: z.coerce.date(),
    dateOfMembership: z.coerce.date(),
    caste: z.enum(["General", "SC", "ST", "OBC", "Other"]),
    gender: z.enum(["Male", "Female", "Other"]),
    aadharCard: z.string().optional(),
    panCard: z.string().optional(),
    mobileNumber: z.string().regex(/^\d{10}$/, { message: "Mobile number must be exactly 10 digits." }),
    landHolding: z.coerce.number().min(0, { message: "Must be a positive number." }),
    khasraNo: z.string().min(1, { message: "Khasra No. is required." }),
    state: z.enum([
        "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
        "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
        "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
        "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh",
        "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
        "Dadra and Nagar Haveli and Daman and Diu", "Lakshadweep", "Delhi", "Puducherry",
        "Ladakh", "Jammu and Kashmir"
    ]),
    shareMoney: z.coerce.number().default(0),
    numberOfShares: z.coerce.number().default(100),
    folioNumber: z.object({
        from: z.coerce.number().default(0),
        to: z.coerce.number().default(0),
    }).default({ from: 0, to: 0 }),
    bankDetails: z.object({
        accountNumber: z.string().optional(),
        ifscCode: z.string().optional(),
        bankName: z.string().optional(),
        accountHolderName: z.string().optional(),
    }).optional(),
    purchases: z.array(z.any()).optional(),
}).refine((data) => data.aadharCard || data.panCard, {
    message: "Either Aadhar Card or Pan Card is required.",
    path: ["aadharCard"],
});

export type FarmerFormValues = z.infer<typeof farmerFormSchema>;
