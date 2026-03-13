import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface InvoiceItem {
    productName: string;
    sku: string;
    hsnCode?: string;
    serialNumbers: string[];
    quantity: number;
    price: number;
    gstRate: number;
    gstAmount: number;
}

interface Transaction {
    _id: string;
    transactionDate: string | Date;
    customerName?: string;
    customerPhone?: string;
    items: InvoiceItem[];
    subtotalAmount: number;
    taxAmount: number;
    totalAmount: number;
    warehouseName?: string;
    soldBy?: string;
}

interface CompanyInfo {
    companyName: string;
    address: string;
    gstNumber?: string;
    cinNumber?: string;
    phoneNumber?: string;
    logo?: string;
    bankDetails?: {
        bankName?: string;
        accountName?: string;
        accountNumber?: string;
        ifscCode?: string;
        branch?: string;
    };
}

const numberToWords = (num: number): string => {
    const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const inWords = (n: number): string => {
        if (n < 20) return a[n];
        if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
        if (n < 1000) return a[Math.floor(n / 100)] + 'Hundred ' + (n % 100 !== 0 ? 'and ' + inWords(n % 100) : '');
        if (n < 100000) return inWords(Math.floor(n / 1000)) + 'Thousand ' + (n % 1000 !== 0 ? inWords(n % 1000) : '');
        if (n < 10000000) return inWords(Math.floor(n / 100000)) + 'Lakh ' + (n % 100000 !== 0 ? inWords(n % 100000) : '');
        return inWords(Math.floor(n / 10000000)) + 'Crore ' + (n % 10000000 !== 0 ? inWords(n % 10000000) : '');
    };

    const str = num.toString().split('.');
    let words = inWords(parseInt(str[0])) + 'Rupees ';
    if (str.length > 1 && parseInt(str[1]) > 0) {
        words += 'and ' + inWords(parseInt(str[1])) + 'Paise ';
    }
    return words + 'Only';
};

export const generateTaxInvoice = async (
    transaction: Transaction,
    companyInfo: CompanyInfo,
) => {
    const doc = new jsPDF();
    const margin = 14;
    let currentY = 20;

    // --- Header ---
    if (companyInfo.logo) {
        try {
            // Adding logo if available (requires the image to be pre-loaded or a URL)
            // For now, let's just use text for the logo placeholder if fetch fails
            doc.addImage(companyInfo.logo, 'PNG', margin, currentY - 5, 30, 30);
            doc.setFontSize(22);
            doc.setFont("helvetica", "bold");
            doc.text(companyInfo.companyName, margin + 35, currentY + 10);
            currentY += 35;
        } catch (e) {
            doc.setFontSize(22);
            doc.setFont("helvetica", "bold");
            doc.text(companyInfo.companyName, margin, currentY + 5);
            currentY += 15;
        }
    } else {
        doc.setFontSize(22);
        doc.setFont("helvetica", "bold");
        doc.text(companyInfo.companyName, margin, currentY + 5);
        currentY += 15;
    }

    // Company Contact details
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    const addressLines = doc.splitTextToSize(companyInfo.address || "", 80);
    doc.text(addressLines, margin, currentY);
    
    const detailsX = 140;
    let detailsY = 45; // Fixed starting point for top-right details
    if (!companyInfo.logo) detailsY = 25;

    doc.setFontSize(10);
    doc.text(`GSTIN: ${companyInfo.gstNumber || "N/A"}`, detailsX, detailsY);
    doc.text(`CIN: ${companyInfo.cinNumber || "N/A"}`, detailsX, detailsY + 5);
    doc.text(`Phone: ${companyInfo.phoneNumber || "N/A"}`, detailsX, detailsY + 10);

    currentY = Math.max(currentY + (addressLines.length * 5) + 5, detailsY + 20);

    doc.setDrawColor(200);
    doc.line(margin, currentY, 210 - margin, currentY);
    currentY += 10;

    // --- Tax Invoice Label ---
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("TAX INVOICE", 105, currentY, { align: "center" });
    currentY += 10;

    // --- Invoice & Customer Info ---
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Bill To:", margin, currentY);
    doc.text("Invoice Details:", detailsX, currentY);
    currentY += 5;

    doc.setFont("helvetica", "normal");
    doc.text(`Name: ${transaction.customerName || "Walk-in Customer"}`, margin, currentY);
    doc.text(`Invoice No: ${transaction._id}`, detailsX, currentY);
    currentY += 5;

    doc.text(`Phone: ${transaction.customerPhone || "N/A"}`, margin, currentY);
    const orderDate = new Date(transaction.transactionDate);
    doc.text(`Date: ${orderDate.toLocaleDateString()} ${orderDate.toLocaleTimeString()}`, detailsX, currentY);
    currentY += 5;

    if (transaction.warehouseName) {
        doc.text(`Place of Supply: ${transaction.warehouseName}`, margin, currentY);
    }
    doc.text(`Billed By: ${transaction.soldBy || "N/A"}`, detailsX, currentY);
    currentY += 10;

    // --- Items Table ---
    const tableData = transaction.items.map((item, index) => {
        const taxableValue = item.price * item.quantity;
        return [
            index + 1,
            { content: `${item.productName}\nS/N: ${item.serialNumbers.join(", ")}`, styles: { fontSize: 8 } },
            item.hsnCode || "N/A",
            item.quantity,
            item.price.toFixed(2),
            taxableValue.toFixed(2),
            `${item.gstRate}%`,
            item.gstAmount.toFixed(2),
            (taxableValue + item.gstAmount).toFixed(2)
        ];
    });

    autoTable(doc, {
        startY: currentY,
        head: [['#', 'Description of Goods', 'HSN/SAC', 'Qty', 'Unit Price', 'Taxable Val', 'GST %', 'GST Amt', 'Total']],
        body: tableData,
        theme: 'grid',
        headStyles: { fillColor: [40, 40, 40], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
        styles: { fontSize: 9, cellPadding: 3 },
        columnStyles: {
            0: { cellWidth: 8 },
            1: { cellWidth: 50 },
            2: { cellWidth: 20 },
            3: { cellWidth: 10, halign: 'center' },
            4: { cellWidth: 20, halign: 'right' },
            5: { cellWidth: 20, halign: 'right' },
            6: { cellWidth: 15, halign: 'center' },
            7: { cellWidth: 20, halign: 'right' },
            8: { cellWidth: 20, halign: 'right' }
        },
    });

    let finalY = (doc as any).lastAutoTable.finalY + 10;

    // --- Totals Summary ---
    const summaryX = 130;
    doc.setFont("helvetica", "normal");
    doc.text("Total Taxable Value:", summaryX, finalY);
    doc.text(`Rs. ${transaction.subtotalAmount.toFixed(2)}`, 200 - margin, finalY, { align: "right" });
    finalY += 6;

    // Detailed GST Breakdown (Half CGST + Half SGST for intra-state)
    // For simplicity, we assume same state for now as address info of customer is limited.
    const halfTax = transaction.taxAmount / 2;
    doc.text("CGST Amount:", summaryX, finalY);
    doc.text(`Rs. ${halfTax.toFixed(2)}`, 200 - margin, finalY, { align: "right" });
    finalY += 6;
    doc.text("SGST Amount:", summaryX, finalY);
    doc.text(`Rs. ${halfTax.toFixed(2)}`, 200 - margin, finalY, { align: "right" });
    finalY += 6;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Grand Total:", summaryX, finalY + 4);
    doc.text(`Rs. ${transaction.totalAmount.toFixed(2)}`, 200 - margin, finalY + 4, { align: "right" });
    finalY += 15;

    // --- Amount in Words ---
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Amount in Words:", margin, finalY);
    doc.setFont("helvetica", "normal");
    doc.text(numberToWords(Math.round(transaction.totalAmount)), margin, finalY + 5);
    finalY += 20;

    // --- Bank Details ---
    if (companyInfo.bankDetails && companyInfo.bankDetails.bankName) {
        doc.setFont("helvetica", "bold");
        doc.text("Bank Details for Payment:", margin, finalY);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(`Bank: ${companyInfo.bankDetails.bankName}`, margin, finalY + 5);
        doc.text(`A/C Name: ${companyInfo.bankDetails.accountName}`, margin, finalY + 10);
        doc.text(`A/C No: ${companyInfo.bankDetails.accountNumber}`, margin, finalY + 15);
        doc.text(`IFSC: ${companyInfo.bankDetails.ifscCode}`, margin, finalY + 20);
        finalY += 30;
    }

    // --- Footer / Declaration ---
    doc.setFontSize(8);
    const declaration = "Declaration: We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.";
    doc.text(declaration, margin, 280);
    
    doc.setFont("helvetica", "bold");
    doc.text(`For ${companyInfo.companyName}`, 140, 260);
    doc.text("Authorised Signatory", 140, 280);

    const fileName = `Invoice_${transaction._id}_${new Date().getTime()}.pdf`;
    doc.save(fileName);
    return fileName;
};
