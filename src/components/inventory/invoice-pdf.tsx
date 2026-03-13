"use client";

import jsPDF from "jspdf";

interface InvoiceItem {
  description: string;
  quantity: number;
  rate: number;
  sgst: number;
  cgst: number;
  cess: number;
  productId?: string;
  productName?: string;
}

interface Invoice {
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
  notes: string;
  terms: string;
  totals?: {
    subtotal?: number;
    sgst?: number;
    cgst?: number;
    cess?: number;
    grandTotal?: number;
  };
}

interface CompanyInfo {
  companyName?: string;
  formerName?: string;
  cinNumber?: string;
  gstNumber?: string;
  address?: string;
  phoneNumber?: string;
  accountEmail?: string;
  website?: string;
  logo?: string;
}

export async function generateInvoicePDF(
  invoice: Invoice,
  companyInfo?: CompanyInfo
) {
  try {
    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;
    let yPos = margin;

    // Colors
    const orangeR = 201;
    const orangeG = 100;
    const orangeB = 66;
    const darkGreyR = 245;
    const darkGreyG = 244;
    const darkGreyB = 238;

    // Calculate totals if not provided
    const subtotal =
      invoice.totals?.subtotal ??
      invoice.items.reduce((sum, item) => sum + item.quantity * item.rate, 0);
    const sgst =
      invoice.totals?.sgst ??
      invoice.items.reduce(
        (sum, item) => sum + (item.quantity * item.rate * item.sgst) / 100,
        0
      );
    const cgst =
      invoice.totals?.cgst ??
      invoice.items.reduce(
        (sum, item) => sum + (item.quantity * item.rate * item.cgst) / 100,
        0
      );
    const cess =
      invoice.totals?.cess ??
      invoice.items.reduce(
        (sum, item) => sum + (item.quantity * item.rate * item.cess) / 100,
        0
      );
    const grandTotal =
      invoice.totals?.grandTotal ?? subtotal + sgst + cgst + cess;

    // Header: Two strips at the top (like quotation)
    const stripHeight = 3;
    // First strip: Orange
    pdf.setFillColor(orangeR, orangeG, orangeB);
    pdf.rect(0, 0, pageWidth, stripHeight, "F");
    
    // Second strip: Dark grey
    pdf.setFillColor(darkGreyR, darkGreyG, darkGreyB);
    pdf.rect(0, stripHeight, pageWidth, stripHeight, "F");

    yPos = stripHeight * 2 + 5; // Spacing below strips

    // Logo on the right side below the strips - maintain aspect ratio
    let logoHeight = 0;
    try {
      let logoUrl = companyInfo?.logo;
      if (!logoUrl) {
        // Fallback to default logo
        logoUrl = "/logo.png";
      }
      
      const logoResponse = await fetch(logoUrl);
      if (logoResponse.ok) {
        const logoBlob = await logoResponse.blob();
        const logoDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(logoBlob);
        });
        
        // Get image dimensions to maintain aspect ratio
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = logoDataUrl;
        });
        
        // Calculate dimensions maintaining aspect ratio
        const maxLogoHeight = 20; // Maximum height in mm
        const aspectRatio = img.width / img.height;
        logoHeight = maxLogoHeight;
        const logoWidth = logoHeight * aspectRatio;
        
        pdf.addImage(logoDataUrl, "PNG", pageWidth - logoWidth - margin, yPos, logoWidth, logoHeight);
      }
    } catch (error) {
      console.log("Logo not loaded, continuing without it");
    }

    yPos += logoHeight + 8; // Move below logo

    // "TAX INVOICE" heading centered (larger and more prominent)
    pdf.setTextColor(0, 0, 0);
    pdf.setFontSize(22);
    pdf.setFont("helvetica", "bold");
    pdf.text("TAX INVOICE", pageWidth / 2, yPos, { align: "center" });

    yPos += 12;

    // Invoice Details Section - Left side
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(orangeR, orangeG, orangeB);

    const invoiceDate = new Date(invoice.invoiceDate).toLocaleDateString(
      "en-GB",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }
    );
    const dueDate = new Date(invoice.dueDate).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    pdf.text("Invoice No:", margin, yPos);
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.text(invoice.number, margin + 35, yPos);
    
    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.setFont("helvetica", "bold");
    pdf.text("Invoice Date:", margin, yPos + 6);
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.text(invoiceDate, margin + 35, yPos + 6);

    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.setFont("helvetica", "bold");
    pdf.text("Due Date:", margin, yPos + 12);
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.text(dueDate, margin + 35, yPos + 12);

    // Bill To Section (Right side)
    const billToX = pageWidth - margin - 60;
    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text("Bill To:", billToX, yPos);

    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    let billToY = yPos + 6;

    if (invoice.billTo.company) {
      pdf.setFont("helvetica", "bold");
      pdf.text(invoice.billTo.company, billToX, billToY);
      billToY += 5;
    }

    if (invoice.billTo.name) {
      pdf.setFont("helvetica", "normal");
      pdf.text(invoice.billTo.name, billToX, billToY);
      billToY += 5;
    }

    if (invoice.billTo.gstin) {
      pdf.text(`GSTIN: ${invoice.billTo.gstin}`, billToX, billToY);
      billToY += 5;
    }

    if (invoice.billTo.address) {
      const addressLines = pdf.splitTextToSize(
        invoice.billTo.address,
        60
      );
      addressLines.forEach((line: string) => {
        pdf.text(line, billToX, billToY);
        billToY += 4;
      });
    }

    if (invoice.billTo.city || invoice.billTo.state) {
      const cityState = [invoice.billTo.city, invoice.billTo.state]
        .filter(Boolean)
        .join(", ");
      if (cityState) {
        pdf.text(cityState, billToX, billToY);
        billToY += 5;
      }
    }

    yPos = Math.max(yPos + 18, billToY + 10);

    // Table Header
    pdf.setFillColor(orangeR, orangeG, orangeB);
    pdf.roundedRect(margin, yPos, pageWidth - 2 * margin, 8, 1, 1, "F");

    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);

    const availableWidth = pageWidth - 2 * margin;
    
    // Adjusted column widths to fit properly
    const colWidths = {
      sno: 8,
      description: 65,
      qty: 12,
      rate: 18,
      sgst: 12,
      cgst: 12,
      cess: 12,
      total: 23,
    };

    // Verify total doesn't exceed available width
    const numColumns = Object.keys(colWidths).length;
    const totalColWidth = Object.values(colWidths).reduce((a, b) => a + b, 0);
    if (totalColWidth > availableWidth) {
      const scale = availableWidth / totalColWidth;
      Object.keys(colWidths).forEach((key) => {
        colWidths[key as keyof typeof colWidths] = Math.floor(
          colWidths[key as keyof typeof colWidths] * scale
        );
      });
    }

    let xPos = margin + 2;
    pdf.text("S.No", xPos, yPos + 5.5);
    xPos += colWidths.sno;
    pdf.text("Description", xPos, yPos + 5.5);
    xPos += colWidths.description;
    pdf.text("Qty", xPos + colWidths.qty / 2, yPos + 5.5, { align: "center" });
    xPos += colWidths.qty;
    pdf.text("Rate", xPos + colWidths.rate / 2, yPos + 5.5, { align: "center" });
    xPos += colWidths.rate;
    pdf.text("SGST", xPos + colWidths.sgst / 2, yPos + 5.5, { align: "center" });
    xPos += colWidths.sgst;
    pdf.text("CGST", xPos + colWidths.cgst / 2, yPos + 5.5, { align: "center" });
    xPos += colWidths.cgst;
    pdf.text("Cess", xPos + colWidths.cess / 2, yPos + 5.5, { align: "center" });
    xPos += colWidths.cess;
    pdf.text("Total", xPos + colWidths.total - 2, yPos + 5.5, { align: "right" });

    yPos += 8;

    // Table Rows
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);

    invoice.items.forEach((item, index) => {
      // Check if we need a new page
      if (yPos > pageHeight - 60) {
        pdf.addPage();
        yPos = margin;
      }

      const itemSubtotal = item.quantity * item.rate;
      const itemSgst = (itemSubtotal * item.sgst) / 100;
      const itemCgst = (itemSubtotal * item.cgst) / 100;
      const itemCess = (itemSubtotal * item.cess) / 100;
      const itemTotal = itemSubtotal + itemSgst + itemCgst + itemCess;

      // Row background (alternating)
      if (index % 2 === 0) {
        pdf.setFillColor(250, 250, 250);
        pdf.rect(margin, yPos - 2, pageWidth - 2 * margin, 6, "F");
      }

      xPos = margin + 2;
      pdf.text(String(index + 1), xPos, yPos + 4);
      xPos += colWidths.sno;

      // Description (may wrap)
      const descLines = pdf.splitTextToSize(
        item.description || "-",
        colWidths.description - 2
      );
      pdf.text(descLines[0], xPos, yPos + 4);
      xPos += colWidths.description;

      pdf.text(String(item.quantity), xPos + colWidths.qty / 2, yPos + 4, {
        align: "center",
      });
      xPos += colWidths.qty;

      pdf.text(`₹${item.rate.toFixed(2)}`, xPos + colWidths.rate / 2, yPos + 4, {
        align: "center",
      });
      xPos += colWidths.rate;

      pdf.text(`${item.sgst}%`, xPos + colWidths.sgst / 2, yPos + 4, {
        align: "center",
      });
      xPos += colWidths.sgst;

      pdf.text(`${item.cgst}%`, xPos + colWidths.cgst / 2, yPos + 4, {
        align: "center",
      });
      xPos += colWidths.cgst;

      pdf.text(`${item.cess}%`, xPos + colWidths.cess / 2, yPos + 4, {
        align: "center",
      });
      xPos += colWidths.cess;

      pdf.text(`₹${itemTotal.toFixed(2)}`, xPos + colWidths.total - 2, yPos + 4, {
        align: "right",
      });

      // Handle wrapped description - adjust yPos if description wrapped
      if (descLines.length > 1) {
        yPos += 4 * (descLines.length - 1);
      }

      yPos += 6;
    });

    // Totals Section
    yPos += 5;
    const totalsX = pageWidth - margin - colWidths.total - 2;
    const labelX = totalsX - 45;

    pdf.setFontSize(9);
    pdf.setFont("helvetica", "normal");

    pdf.text("Subtotal:", labelX, yPos, { align: "right" });
    pdf.text(`₹${subtotal.toFixed(2)}`, totalsX, yPos, { align: "right" });
    yPos += 6;

    pdf.text("SGST:", labelX, yPos, { align: "right" });
    pdf.text(`₹${sgst.toFixed(2)}`, totalsX, yPos, { align: "right" });
    yPos += 6;

    pdf.text("CGST:", labelX, yPos, { align: "right" });
    pdf.text(`₹${cgst.toFixed(2)}`, totalsX, yPos, { align: "right" });
    yPos += 6;

    pdf.text("Cess:", labelX, yPos, { align: "right" });
    pdf.text(`₹${cess.toFixed(2)}`, totalsX, yPos, { align: "right" });
    yPos += 6;

    // Grand Total
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.text("Grand Total:", labelX, yPos, { align: "right" });
    pdf.text(`₹${grandTotal.toFixed(2)}`, totalsX, yPos, { align: "right" });

    yPos += 10;

    // Notes and Terms
    if (invoice.notes || invoice.terms) {
      pdf.setTextColor(0, 0, 0);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);

      if (invoice.notes) {
        pdf.setFont("helvetica", "bold");
        pdf.text("Notes:", margin, yPos);
        pdf.setFont("helvetica", "normal");
        const notesLines = pdf.splitTextToSize(
          invoice.notes,
          pageWidth - 2 * margin
        );
        notesLines.forEach((line: string) => {
          pdf.text(line, margin, yPos + 5);
          yPos += 4;
        });
        yPos += 3;
      }

      if (invoice.terms) {
        pdf.setFont("helvetica", "bold");
        pdf.text("Terms & Conditions:", margin, yPos);
        pdf.setFont("helvetica", "normal");
        const termsLines = pdf.splitTextToSize(
          invoice.terms,
          pageWidth - 2 * margin
        );
        termsLines.forEach((line: string) => {
          pdf.text(line, margin, yPos + 5);
          yPos += 4;
        });
      }
    }

    // Footer
    const footerY = pageHeight - 20;
    pdf.setFontSize(8);
    pdf.setTextColor(100, 100, 100);
    pdf.setFont("helvetica", "italic");
    pdf.text(
      "This is a computer generated invoice",
      pageWidth / 2,
      footerY,
      {
        align: "center",
      }
    );

    // Company Footer Info (if available)
    if (companyInfo) {
      let footerYOffset = footerY + 5;
      pdf.setFontSize(7);
      pdf.setTextColor(0, 0, 0);
      pdf.setFont("helvetica", "normal");

      const textMaxWidth = pageWidth - 2 * margin;

      // Company Name
      if (companyInfo.companyName) {
        pdf.setFont("helvetica", "bold");
        pdf.text(companyInfo.companyName, margin, footerY + footerYOffset);
        footerYOffset += 4;
      }

      // Former Name (if exists)
      if (companyInfo.formerName) {
        pdf.setFont("helvetica", "normal");
        pdf.text(
          `(Formerly known as ${companyInfo.formerName})`,
          margin,
          footerY + footerYOffset
        );
        footerYOffset += 4;
      }

      // CIN and GST Number
      const cinGstParts: string[] = [];
      if (companyInfo.cinNumber) {
        cinGstParts.push(`CIN: ${companyInfo.cinNumber}`);
      }
      if (companyInfo.gstNumber) {
        cinGstParts.push(`GST No: ${companyInfo.gstNumber}`);
      }
      if (cinGstParts.length > 0) {
        pdf.text(cinGstParts.join(" | "), margin, footerY + footerYOffset);
        footerYOffset += 4;
      }

      // Address
      if (companyInfo.address) {
        const addressLines = pdf.splitTextToSize(
          companyInfo.address,
          textMaxWidth
        );
        addressLines.forEach((line: string) => {
          pdf.text(line, margin, footerY + footerYOffset);
          footerYOffset += 4;
        });
      }

      // Phone Number
      if (companyInfo.phoneNumber) {
        const phoneText = `TEL: ${companyInfo.phoneNumber}`;
        pdf.text(phoneText, margin, footerY + footerYOffset);
        footerYOffset += 4;
      }

      // Email and Website
      const contactParts: string[] = [];
      if (companyInfo.accountEmail) {
        contactParts.push(companyInfo.accountEmail);
      }
      if (companyInfo.website) {
        contactParts.push(companyInfo.website);
      }
      if (contactParts.length > 0) {
        pdf.text(contactParts.join(" | "), margin, footerY + footerYOffset);
      }
    }

    // Save PDF
    const fileName = `Invoice_${invoice.number.replace(/\//g, "_")}_${Date.now()}.pdf`;
    pdf.save(fileName);
  } catch (error) {
    console.error("Error generating invoice PDF:", error);
    throw error;
  }
}
