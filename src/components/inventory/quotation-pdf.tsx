"use client";

import jsPDF from "jspdf";

interface Product {
  _id: string;
  itemName: string;
  sku: string;
  description?: string;
  price: number;
  gstRate?: number;
  discount?: number;
  maxDiscount?: number;
  margin?: number;
  productType?: string;
  featured?: boolean;
  categoryName?: string;
  inclusions?: Array<string | { productId: string; quantity?: number }>;
}

interface SelectedProduct {
  product: Product;
  quantity: number;
  discount: number;
}

interface QuotationPDFProps {
  selectedProducts: SelectedProduct[];
  companyName?: string;
  companyAddress?: string;
  customerName?: string;
  customerAddress?: string;
  quotationNumber?: string;
  quotationDate?: Date;
  kindAttention?: string;
  subject?: string;
  companyInfo?: any;
  employeeInfo?: any;
  allProducts?: Product[]; // All products to resolve inclusion names
}

// Helper function to calculate final price
const calculateFinalPrice = (
  price: number,
  margin: number = 0,
  discount: number = 0,
  gstRate: number = 0,
  quantity: number = 1
) => {
  const priceWithMargin = price * (1 + margin / 100);
  const priceAfterDiscount = priceWithMargin * (1 - discount / 100);
  const priceWithGST = priceAfterDiscount * (1 + gstRate / 100);
  return priceWithGST * quantity;
};

export async function generateQuotationPDF({
  selectedProducts,
  quotationNumber,
  quotationDate = new Date(),
  kindAttention,
  subject = "Quotation for Products",
  companyInfo,
  employeeInfo,
  allProducts = [],
}: QuotationPDFProps) {
  if (selectedProducts.length === 0) {
    throw new Error("Please select at least one product to generate quotation.");
  }

  try {
    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;
    let yPos = 0;

    // Prepare products data with inclusions
    interface ProductRow {
      itemName: string;
      quantity: number;
      discount: number;
      gstRate: number;
      finalPrice: number;
      isInclusion: boolean;
    }

    const productRows: ProductRow[] = [];

    selectedProducts.forEach((selectedItem) => {
      const { product, quantity, discount } = selectedItem;
      const margin = product.margin || 0;
      const gstRate = product.gstRate || 0;

      // Calculate final price for the main product
      const finalPrice = calculateFinalPrice(
        product.price,
        margin,
        discount,
        gstRate,
        quantity
      );

      // Clean item name (remove %% prefix)
      const cleanMainProductName = (product.itemName || "").replace(/^%%\s*/, "").replace(/\s*%%\s*/g, " ").trim();

      // Add main product
      productRows.push({
        itemName: product.sku ? `${cleanMainProductName} (${product.sku})` : cleanMainProductName,
        quantity,
        discount,
        gstRate,
        finalPrice,
        isInclusion: false,
      });

      // Add inclusions if any (now saved as productName + quantity only)
      if (product.inclusions && product.inclusions.length > 0) {
        product.inclusions.forEach((inc: any) => {
          const qty = inc?.quantity ? Number(inc.quantity) || 1 : 1;
          const rawName =
            (inc && typeof inc === "object" && (inc.productName || inc.text)) ||
            (typeof inc === "string" ? inc : "");
          const cleanName = (rawName || "")
            .replace(/^%%\s*/, "")
            .replace(/\s*%%\s*/g, " ")
            .trim() || "Inclusion";

          productRows.push({
            itemName: cleanName,
            quantity: qty * quantity, // multiply by main product qty
            discount: 0,
            gstRate: 0,
            finalPrice: 0,
            isInclusion: true,
          });
        });
      }
    });

    // Color scheme
    // Orange: #C96442
    const orangeR = 201;
    const orangeG = 100;
    const orangeB = 66;
    // Dark grey/blue: #34495E = RGB(52, 73, 94)
    const darkGreyR = 245;
    const darkGreyG = 244;
    const darkGreyB = 238;

    // Header: Two strips at the top
    const stripHeight = 3;
    // First strip: Orange
    pdf.setFillColor(orangeR, orangeG, orangeB);
    pdf.rect(0, 0, pageWidth, stripHeight, "F");

    // Second strip: Grey and blue mix (dark grey)
    pdf.setFillColor(darkGreyR, darkGreyG, darkGreyB);
    pdf.rect(0, stripHeight, pageWidth, stripHeight, "F");

    yPos = stripHeight * 2 + 5; // Spacing below strips

    // Logo on the right side below the strips - maintain aspect ratio
    // Use logo from company info if available, otherwise try default logo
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

        // Calculate dimensions maintaining aspect ratio (landscape logo)
        const maxLogoHeight = 20; // Maximum height in mm
        const aspectRatio = img.width / img.height;
        logoHeight = maxLogoHeight;
        const logoWidth = logoHeight * aspectRatio;

        pdf.addImage(logoDataUrl, "PNG", pageWidth - logoWidth - margin, yPos, logoWidth, logoHeight);
      }
    } catch (error) {
      console.log("Logo not loaded, continuing without it");
    }

    // "STRICTLY CONFIDENTIAL" on the leftmost
    pdf.setTextColor(100, 100, 100);
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "italic");
    pdf.text("STRICTLY CONFIDENTIAL", margin, yPos + 5);

    yPos += logoHeight + 8; // Move below logo

    // "QUOTATION" heading centered (reduced font size)
    pdf.setTextColor(0, 0, 0);
    pdf.setFontSize(14);
    pdf.setFont("helvetica", "bold");
    pdf.text("QUOTATION", pageWidth / 2, yPos, { align: "center" });

    yPos += 10;

    // Quotation Details Section - Fields on the left
    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");

    // Use provided quotation number or generate default
    const quotationNo = quotationNumber || `TRSRPC/${String(quotationDate.getMonth() + 1).padStart(2, "0")}/${String(quotationDate.getDate()).padStart(2, "0")}${String(quotationDate.getFullYear()).slice(-2)}`;
    const formattedDate = quotationDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    pdf.text("Quotation No:", margin, yPos);
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.text(quotationNo, margin + 35, yPos);

    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.setFont("helvetica", "bold");
    pdf.text("Date:", margin, yPos + 6);
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.text(formattedDate, margin + 35, yPos + 6);

    yPos += 12;
    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.setFont("helvetica", "bold");
    pdf.text("Kind Attention:", margin, yPos);
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    const kindAttentionText = kindAttention || "___________________________";
    pdf.text(kindAttentionText, margin + 35, yPos);

    yPos += 6;
    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.setFont("helvetica", "bold");
    pdf.text("Subject:", margin, yPos);
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.text(subject, margin + 35, yPos);

    yPos += 10;

    // Letter starting with "Dear Sir,"
    pdf.setFontSize(10);
    pdf.text("Dear Sir,", margin, yPos);
    yPos += 6;

    pdf.setFontSize(9);
    // Include subject in the letter text after "quotation for"
    const letterText = `We are pleased to offer you quotation for ${subject}.`;
    // Split long text into multiple lines if needed
    const letterLines = pdf.splitTextToSize(letterText, pageWidth - 2 * margin);
    letterLines.forEach((line: string) => {
      pdf.text(line, margin, yPos);
      yPos += 5;
    });

    yPos += 5;

    // "BUDGETARY QUOTE:" heading in orange
    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.text("BUDGETARY QUOTE:", margin, yPos);
    yPos += 7;

    // Table Header with orange background
    pdf.setFillColor(orangeR, orangeG, orangeB);
    pdf.roundedRect(margin, yPos, pageWidth - 2 * margin, 8, 1, 1, "F");

    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);

    // Calculate available width (page width minus margins)
    const availableWidth = pageWidth - 2 * margin;

    // Column widths for table with nos, discount, GST, and final price
    // Adjusted for better spacing and readability
    const colWidths = {
      sno: 12,
      item: 55,
      nos: 15, // Quantity
      discount: 18,
      gst: 15,
      finalPrice: 30,
    };

    // Column padding for better spacing
    const colPadding = 3;

    // Verify total doesn't exceed available width (including padding between columns)
    const numColumns = Object.keys(colWidths).length;
    const totalPadding = colPadding * (numColumns - 1);
    const totalColWidth = Object.values(colWidths).reduce((a, b) => a + b, 0) + totalPadding;
    if (totalColWidth > availableWidth) {
      // Scale down proportionally if needed
      const scale = (availableWidth - totalPadding) / (totalColWidth - totalPadding);
      Object.keys(colWidths).forEach((key) => {
        colWidths[key as keyof typeof colWidths] = Math.floor(
          colWidths[key as keyof typeof colWidths] * scale
        );
      });
    }

    let xPos = margin + colPadding;
    pdf.text("S.NO", xPos, yPos + 5.5);
    xPos += colWidths.sno + colPadding;
    pdf.text("DESCRIPTION OF ITEMS", xPos, yPos + 5.5);
    xPos += colWidths.item + colPadding;
    pdf.text("NOS", xPos + colWidths.nos / 2, yPos + 5.5, { align: "center" });
    xPos += colWidths.nos + colPadding;
    pdf.text("DISCOUNT", xPos + colWidths.discount / 2, yPos + 5.5, { align: "center" });
    xPos += colWidths.discount + colPadding;
    pdf.text("GST", xPos + colWidths.gst / 2, yPos + 5.5, { align: "center" });
    xPos += colWidths.gst + colPadding;
    pdf.text("FINAL PRICE (INR)", xPos + colWidths.finalPrice - colPadding, yPos + 5.5, { align: "right" });
    yPos += 8;

    // Table Rows
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);

    let itemIndex = 0;
    let grandTotal = 0;

    productRows.forEach((product) => {
      // Only add to grand total if it's not an inclusion (inclusions are already included in parent price)
      if (!product.isInclusion) {
        grandTotal += product.finalPrice;
      }
      // Check if we need a new page
      if (yPos > pageHeight - 80) {
        pdf.addPage();
        yPos = stripHeight * 2 + 5;

        // Redraw header strips on new page
        pdf.setFillColor(orangeR, orangeG, orangeB);
        pdf.rect(0, 0, pageWidth, stripHeight, "F");
        pdf.setFillColor(darkGreyR, darkGreyG, darkGreyB);
        pdf.rect(0, stripHeight, pageWidth, stripHeight, "F");

        // Redraw table header
        pdf.setFillColor(orangeR, orangeG, orangeB);
        pdf.roundedRect(margin, yPos, pageWidth - 2 * margin, 8, 1, 1, "F");
        pdf.setTextColor(255, 255, 255);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(8);
        xPos = margin + colPadding;
        pdf.text("S.NO", xPos, yPos + 5.5);
        xPos += colWidths.sno + colPadding;
        pdf.text("DESCRIPTION OF ITEMS", xPos, yPos + 5.5);
        xPos += colWidths.item + colPadding;
        pdf.text("NOS", xPos + colWidths.nos / 2, yPos + 5.5, { align: "center" });
        xPos += colWidths.nos + colPadding;
        pdf.text("DISCOUNT", xPos + colWidths.discount / 2, yPos + 5.5, { align: "center" });
        xPos += colWidths.discount + colPadding;
        pdf.text("GST", xPos + colWidths.gst / 2, yPos + 5.5, { align: "center" });
        xPos += colWidths.gst + colPadding;
        pdf.text("FINAL PRICE (INR)", xPos + colWidths.finalPrice - colPadding, yPos + 5.5, {
          align: "right",
        });
        yPos += 8;
        pdf.setTextColor(0, 0, 0);
        pdf.setFont("helvetica", "normal");
      }

      const isInclusion = product.isInclusion;
      const rowHeight = isInclusion ? 6 : 7;

      // Row border
      pdf.setDrawColor(200, 200, 200);
      pdf.setLineWidth(0.1);
      pdf.rect(margin, yPos, pageWidth - 2 * margin, rowHeight);

      xPos = margin + colPadding;

      // S.NO - only show for main products, not inclusions
      if (!isInclusion) {
        itemIndex++;
        pdf.text(String(itemIndex).padStart(2, "0"), xPos, yPos + 5);
      } else {
        // Draw a subtle connector for inclusions, aligned under the item column start
        pdf.setDrawColor(150, 150, 150);
        pdf.setLineWidth(0.3);
        const connectorTop = yPos + 1;
        const connectorBottom = yPos + rowHeight - 1;
        const connectorX = xPos + colWidths.sno + 6; // shift right into item column
        pdf.line(connectorX, connectorTop, connectorX, connectorBottom);
        pdf.line(connectorX, connectorBottom, connectorX + 6, connectorBottom);
      }
      xPos += colWidths.sno + colPadding;

      // Item name - indent inclusions
      // Clean item name (remove %% prefix) before displaying
      let itemName = (product.itemName || "-").replace(/^%%\s*/, "").replace(/\s*%%\s*/g, " ").trim();
      const indentOffset = isInclusion ? 12 : 0;
      // Append quantity inline for inclusions (hide NOS column value)
      const inclusionQtySuffix =
        isInclusion && product.quantity
          ? ` (${product.quantity})`
          : isInclusion
            ? " (1)"
            : "";
      const displayName = isInclusion
        ? `${itemName}${inclusionQtySuffix}`
        : itemName;
      pdf.setFontSize(isInclusion ? 7 : 8);
      pdf.setTextColor(isInclusion ? 100 : 0, isInclusion ? 100 : 0, isInclusion ? 100 : 0);
      pdf.text(
        displayName.substring(0, isInclusion ? 40 : 30),
        xPos + indentOffset,
        yPos + 5
      );
      pdf.setTextColor(0, 0, 0);
      pdf.setFontSize(8);
      xPos += colWidths.item + colPadding;

      // Quantity (NOS) - center aligned
      if (isInclusion) {
        pdf.text("", xPos + colWidths.nos / 2, yPos + 5, { align: "center" });
      } else {
        pdf.text(String(product.quantity || 1), xPos + colWidths.nos / 2, yPos + 5, { align: "center" });
      }
      xPos += colWidths.nos + colPadding;

      // Discount - center aligned (not applicable for inclusions)
      if (isInclusion) {
        pdf.text("-", xPos + colWidths.discount / 2, yPos + 5, { align: "center" });
      } else {
        const discountPercent = product.discount || 0;
        if (discountPercent > 0) {
          pdf.text(`${discountPercent.toFixed(1)}%`, xPos + colWidths.discount / 2, yPos + 5, { align: "center" });
        } else {
          pdf.text("-", xPos + colWidths.discount / 2, yPos + 5, { align: "center" });
        }
      }
      xPos += colWidths.discount + colPadding;

      // GST - center aligned (not applicable for inclusions)
      if (isInclusion) {
        pdf.text("-", xPos + colWidths.gst / 2, yPos + 5, { align: "center" });
      } else {
        const gstPercent = product.gstRate || 0;
        if (gstPercent > 0) {
          pdf.text(`${gstPercent.toFixed(1)}%`, xPos + colWidths.gst / 2, yPos + 5, { align: "center" });
        } else {
          pdf.text("-", xPos + colWidths.gst / 2, yPos + 5, { align: "center" });
        }
      }
      xPos += colWidths.gst + colPadding;

      // Final Price - right aligned (not applicable for inclusions)
      if (isInclusion) {
        pdf.text("-", xPos + colWidths.finalPrice - colPadding, yPos + 5, { align: "right" });
      } else {
        const finalPrice = product.finalPrice;
        // Format price with Indian numbering system and use "Rs." instead of ₹ symbol
        const formattedPrice = finalPrice.toLocaleString("en-IN", {
          maximumFractionDigits: 2,
          minimumFractionDigits: finalPrice % 1 === 0 ? 0 : 2
        });
        // Calculate right edge position for proper alignment
        const priceText = `Rs. ${formattedPrice}`;
        const priceX = xPos + colWidths.finalPrice - colPadding;
        pdf.text(priceText, priceX, yPos + 5, { align: "right" });
      }

      yPos += rowHeight;
    });

    // Grand Total - before bank details
    yPos += 10;
    pdf.setDrawColor(200, 200, 200);
    pdf.setLineWidth(0.2);
    pdf.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 8;

    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.text("Grand Total:", pageWidth - margin - colWidths.finalPrice - colWidths.gst - colWidths.discount - colWidths.nos - colWidths.item - colWidths.sno - colPadding * 5, yPos);

    const formattedGrandTotal = grandTotal.toLocaleString("en-IN", {
      maximumFractionDigits: 2,
      minimumFractionDigits: grandTotal % 1 === 0 ? 0 : 2,
    });
    pdf.text(`Rs. ${formattedGrandTotal}`, pageWidth - margin, yPos, { align: "right" });

    // Bank Details Section
    yPos += 15;

    // Check if we need a new page for bank details
    if (yPos > pageHeight - 60) {
      pdf.addPage();
      yPos = stripHeight * 2 + 5;
    }

    pdf.setTextColor(orangeR, orangeG, orangeB);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text("Bank Details:", margin, yPos);

    yPos += 6;
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);

    // Use bank details from company info if available, otherwise show "Unavailable"
    const bankDetailsData = companyInfo?.bankDetails || {};

    const bankDetails = [
      { label: "Name of Bank:", value: bankDetailsData.bankName || "Unavailable" },
      { label: "Account Name:", value: bankDetailsData.accountName || "Unavailable" },
      { label: "Account number:", value: bankDetailsData.accountNumber || "Unavailable" },
      { label: "RTGS/IFSC Code:", value: bankDetailsData.ifscCode || "Unavailable" },
      { label: "Branch:", value: bankDetailsData.branch || "Unavailable" },
    ];

    bankDetails.forEach((detail) => {
      pdf.text(detail.label, margin, yPos);
      pdf.text(detail.value, margin + 45, yPos);
      yPos += 5;
    });

    yPos += 5;
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "normal");
    pdf.text("Thanks & Regards", margin, yPos);
    yPos += 5;
    // Use employee name from database if available, otherwise use default
    const employeeName = employeeInfo?.name || employeeInfo?.firstName || "Tanu";
    pdf.text(employeeName, margin, yPos);
    yPos += 5;
    // Use employee email from database if available
    const employeeEmail = employeeInfo?.email || "";
    if (employeeEmail) {
      pdf.text(employeeEmail, margin, yPos);
      yPos += 5;
    }

    // Footer with dark grey background and orange diagonal section
    const footerHeight = 30;
    const footerY = pageHeight - footerHeight;

    // Dark grey footer background (full width)
    pdf.setFillColor(darkGreyR, darkGreyG, darkGreyB);
    pdf.rect(0, footerY, pageWidth, footerHeight, "F");

    // Orange diagonal/triangular section on the right
    pdf.setFillColor(orangeR, orangeG, orangeB);
    // The diagonal line starts near the top-right of dark grey section and extends towards bottom-right
    // This creates an orange triangle that intrudes into the dark grey area from the right
    // Triangle: diagonal point (top-left of triangle), top-right corner, bottom-right corner
    const triangleWidth = 50; // How far the orange extends into dark grey from right
    const diagonalStartX = pageWidth - triangleWidth; // Where diagonal starts (left edge of triangle at top)
    const triangleHeight = footerHeight;

    // Draw triangle: diagonal goes from top-left point (diagonalStartX, footerY) to bottom-right (pageWidth, footerY + footerHeight)
    // Right edge is full height from top-right to bottom-right
    // Draw using filled rectangles - each slice gets taller from left (diagonal) to right (full height)
    for (let i = 0; i < triangleWidth; i++) {
      const rectWidth = 1;
      // Calculate height: starts at 0 at diagonal point, increases to full height at right edge
      // The diagonal line equation: y increases proportionally as x increases
      const progress = i / triangleWidth; // 0 at left (diagonal start), 1 at right (full height)
      const rectHeight = triangleHeight * progress;
      const rectX = diagonalStartX + i;
      const rectY = footerY; // All rectangles start from top
      pdf.rect(rectX, rectY, rectWidth, rectHeight, "F");
    }

    // Footer text in white (on dark grey background)
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);

    // Ensure text doesn't overlap with orange section
    const textMaxWidth = diagonalStartX - margin - 5;

    // Build footer content dynamically from companyInfo
    let footerYOffset = 6;

    // Company Name
    if (companyInfo?.companyName) {
      pdf.text(companyInfo.companyName, margin, footerY + footerYOffset);
      footerYOffset += 4;
    }

    // Former Name (if exists)
    if (companyInfo?.formerName) {
      pdf.text(`(Formerly known as ${companyInfo.formerName})`, margin, footerY + footerYOffset);
      footerYOffset += 4;
    }

    // CIN and GST Number
    const cinGstParts: string[] = [];
    if (companyInfo?.cinNumber) {
      cinGstParts.push(`CIN: ${companyInfo.cinNumber}`);
    }
    if (companyInfo?.gstNumber) {
      cinGstParts.push(`GST No: ${companyInfo.gstNumber}`);
    }
    if (cinGstParts.length > 0) {
      pdf.text(cinGstParts.join(" | "), margin, footerY + footerYOffset);
      footerYOffset += 4;
    }

    // Address
    if (companyInfo?.address) {
      // Split long address line if needed
      const addressLines = pdf.splitTextToSize(companyInfo.address, textMaxWidth);
      addressLines.forEach((line: string) => {
        pdf.text(line, margin, footerY + footerYOffset);
        footerYOffset += 4;
      });
    }

    // Phone Number
    if (companyInfo?.phoneNumber) {
      const phoneText = `TEL: ${companyInfo.phoneNumber}`;
      pdf.text(phoneText, margin, footerY + footerYOffset);
      footerYOffset += 4;
    }

    // Email and Website
    const contactParts: string[] = [];
    if (companyInfo?.accountEmail) {
      contactParts.push(companyInfo.accountEmail);
    }
    if (companyInfo?.website) {
      contactParts.push(companyInfo.website);
    }
    if (contactParts.length > 0) {
      pdf.text(contactParts.join(" | "), margin, footerY + footerYOffset);
    }

    // Save PDF
    pdf.save(`Quotation_${quotationNo.replace(/\//g, "_")}_${Date.now()}.pdf`);
  } catch (error) {
    console.error("Error generating PDF:", error);
    throw error;
  }
}
