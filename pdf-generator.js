/**
 * PDF Generator Module
 * Generates professional invoices using jsPDF with Slovak diacritics support
 */

class PDFGenerator {
    constructor() {
        this.doc = null;
        this.fontBase64 = null;
    }

    /**
     * Load the DejaVu Sans font data for Slovak diacritics
     */
    async loadFont() {
        if (this.fontBase64) return;

        try {
            // Use embedded base64 font data (avoids CORS issues with file:// protocol)
            if (typeof DEJAVU_SANS_BASE64 !== 'undefined' && DEJAVU_SANS_BASE64) {
                this.fontBase64 = DEJAVU_SANS_BASE64;
                console.log('DejaVuSans font loaded from embedded base64 data');
            } else {
                // Fallback: try to fetch the font file (works when served from a web server)
                const response = await fetch('DejaVuSans.ttf');
                if (!response.ok) throw new Error(`Font fetch failed: ${response.status}`);
                const fontBuffer = await response.arrayBuffer();

                const bytes = new Uint8Array(fontBuffer);
                let binary = '';
                for (let i = 0; i < bytes.length; i++) {
                    binary += String.fromCharCode(bytes[i]);
                }
                this.fontBase64 = btoa(binary);
                console.log('DejaVuSans font loaded via fetch, size:', bytes.length);
            }
        } catch (e) {
            console.warn('Could not load custom font, falling back to helvetica:', e);
            this.fontBase64 = null;
        }
    }

    /**
     * Add a new page and re-apply the font. Returns the new y (top margin).
     */
    newPage() {
        this.doc.addPage();
        if (this.fontBase64) {
            this.doc.setFont('DejaVuSans');
        } else {
            this.doc.setFont('helvetica');
        }
        return 20;
    }

    /**
     * Ensure there is `needed` mm of space remaining on the page.
     * If not, adds a new page and returns the reset y.
     * PAGE_H = 297mm for A4; bottom margin = 15mm → usable bottom = 282.
     */
    ensureSpace(y, needed) {
        const pageH = this.doc.internal.pageSize.height;
        if (y + needed > pageH - 15) {
            return this.newPage();
        }
        return y;
    }

    /**
     * Draw the items-table column header row at position y.
     * Returns y advanced past the header.
     */
    drawItemsHeader(y) {
        this.doc.setFillColor(79, 70, 229);
        this.doc.rect(20, y, 170, 10, 'F');
        this.doc.setTextColor(255, 255, 255);
        this.doc.setFontSize(10);
        y += 7;
        this.doc.text('Popis', 25, y);
        this.doc.text('Množstvo', 100, y);
        this.doc.text('Jedn. cena', 130, y);
        this.doc.text('Celkom', 165, y);
        return y + 8;
    }

    /**
     * Generate PDF invoice
     * @param {Object} data - Invoice data
     */
    async generate(data) {
        await this.loadFont();

        const { jsPDF } = window.jspdf;
        this.doc = new jsPDF('p', 'mm', 'a4');

        // Register DejaVu Sans font directly on this document instance
        if (this.fontBase64) {
            this.doc.addFileToVFS('DejaVuSans.ttf', this.fontBase64);
            this.doc.addFont('DejaVuSans.ttf', 'DejaVuSans', 'normal');
            this.doc.setFont('DejaVuSans');
            console.log('DejaVuSans font registered and set on PDF document');
        } else {
            this.doc.setFont('helvetica');
            console.warn('Using helvetica fallback - diacritics may not display correctly');
        }

        let y = 20; // Starting Y position

        // Header - FAKTÚRA
        this.doc.setFontSize(24);
        this.doc.setTextColor(79, 70, 229); // Primary color
        this.doc.text('FAKTÚRA', 20, y);

        // Invoice number
        this.doc.setFontSize(12);
        this.doc.setTextColor(100, 100, 100);
        this.doc.text(`Číslo: ${data.invoiceNumber}`, 140, y);

        y += 15;

        // Line separator
        this.doc.setDrawColor(79, 70, 229);
        this.doc.setLineWidth(0.5);
        this.doc.line(20, y, 190, y);

        y += 15;

        // Two columns: Supplier | Customer
        this.doc.setFontSize(10);
        this.doc.setTextColor(79, 70, 229);
        this.doc.text('DODÁVATEĽ', 20, y);
        this.doc.text('ODBERATEĽ', 110, y);

        y += 8;

        // Supplier details
        this.doc.setTextColor(40, 40, 40);
        this.doc.setFontSize(11);
        this.doc.text(data.supplier.name || '', 20, y);
        this.doc.text(data.customer.name || '', 110, y);

        y += 6;
        this.doc.setFontSize(9);
        this.doc.setTextColor(80, 80, 80);

        // Address
        if (data.supplier.street) {
            this.doc.text(data.supplier.street, 20, y);
        }
        if (data.customer.street) {
            this.doc.text(data.customer.street, 110, y);
        }

        y += 5;

        // City, ZIP
        const supplierCityZip = [data.supplier.zip, data.supplier.city].filter(Boolean).join(' ');
        const customerCityZip = [data.customer.zip, data.customer.city].filter(Boolean).join(' ');

        if (supplierCityZip) {
            this.doc.text(supplierCityZip, 20, y);
        }
        if (customerCityZip) {
            this.doc.text(customerCityZip, 110, y);
        }

        y += 8;

        // IČO, DIČ
        if (data.supplier.ico) {
            this.doc.text(`IČO: ${data.supplier.ico}`, 20, y);
        }
        if (data.customer.ico) {
            this.doc.text(`IČO: ${data.customer.ico}`, 110, y);
        }

        y += 5;

        if (data.supplier.dic) {
            this.doc.text(`DIČ: ${data.supplier.dic}`, 20, y);
        }
        if (data.customer.dic) {
            this.doc.text(`DIČ: ${data.customer.dic}`, 110, y);
        }

        y += 15;

        // Dates, symbols and payment info
        this.doc.setFillColor(245, 247, 250);
        this.doc.rect(20, y, 170, 34, 'F');

        y += 7;
        this.doc.setTextColor(60, 60, 60);
        this.doc.text(`Dátum vystavenia: ${data.invoiceDate}`, 25, y);
        this.doc.text(`Dátum splatnosti: ${data.dueDate}`, 100, y);

        y += 7;
        this.doc.text(`Dátum dodania: ${data.deliveryDate || '—'}`, 25, y);
        this.doc.text(`Variabilný symbol: ${data.variableSymbol || data.invoiceNumber}`, 100, y);

        y += 7;
        if (data.supplier.iban) {
            this.doc.text(`IBAN: ${data.supplier.iban}`, 25, y);
        }
        if (data.constantSymbol) {
            this.doc.text(`Konštantný symbol: ${data.constantSymbol}`, 100, y);
        }
        if (data.paymentMethod) {
            y += 6;
            this.doc.text(`Forma úhrady: ${data.paymentMethod}`, 25, y);
        }

        y += 15;

        // Intro text for items
        if (data.itemsIntro) {
            this.doc.setFontSize(11);
            this.doc.setTextColor(40,40,40);
            const introLines = this.doc.splitTextToSize(data.itemsIntro, 150);
            introLines.forEach(line => {
                y = this.ensureSpace(y, 8);
                this.doc.text(line, 25, y);
                y += 6;
            });
            y += 4;
        }

        // Items table header
        y = this.ensureSpace(y, 20); // header (10) + at least one row (10)
        y = this.drawItemsHeader(y);

        // Items — with automatic page break
        this.doc.setTextColor(40, 40, 40);
        let total = 0;
        let rowIndex = 0;

        for (const item of data.items) {
            const itemTotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.price) || 0);
            total += itemTotal;

            // Check page space for next row (10mm per row)
            if (y + 10 > this.doc.internal.pageSize.height - 15) {
                y = this.newPage();
                y = this.drawItemsHeader(y);
                rowIndex = 0; // reset stripe counter after new header
            }

            // Alternate row colours
            if (rowIndex % 2 === 0) {
                this.doc.setFillColor(250, 250, 252);
                this.doc.rect(20, y - 5, 170, 10, 'F');
            }

            this.doc.setFontSize(9);
            this.doc.setTextColor(40, 40, 40);
            this.doc.text(item.description || '', 25, y);
            this.doc.text(`${item.quantity || 0} ${item.unit || 'ks'}`, 100, y);
            this.doc.text(`${this.formatPrice(item.price)} €`, 130, y);
            this.doc.text(`${this.formatPrice(itemTotal)} €`, 165, y);

            y += 10;
            rowIndex++;
        }

        // ── Footer block: total + VAT note + contact + bank + signature + QR ──
        // Needs at least: 5(gap)+10(line)+10(total)+20(VAT/contact)+20(sig)+50(QR+label) = ~115mm
        // If not enough space, start a fresh page.
        const FOOTER_NEEDED = 115;
        y = this.ensureSpace(y, FOOTER_NEEDED);

        // Total
        y += 5;
        this.doc.setDrawColor(79, 70, 229);
        this.doc.line(20, y, 190, y);

        y += 10;
        this.doc.setFontSize(14);
        this.doc.setTextColor(79, 70, 229);
        this.doc.text('CELKOM K ÚHRADE:', 100, y);
        this.doc.setFontSize(16);
        this.doc.text(`${this.formatPrice(total)} €`, 165, y);

        // Footer - Note about VAT
        y += 20;
        this.doc.setFontSize(9);
        this.doc.setTextColor(120, 120, 120);
        this.doc.text('Nie som platca DPH.', 20, y);

        // Contact info
        if (data.supplier.phone || data.supplier.email) {
            y += 8;
            const contact = [data.supplier.phone, data.supplier.email].filter(Boolean).join(' | ');
            this.doc.text(contact, 20, y);
        }

        // Bank info
        if (data.supplier.bank) {
            y += 5;
            this.doc.text(`Banka: ${data.supplier.bank}`, 20, y);
        }

        // Signature area (left side) — always at same y as QR
        const footerY = y + 20;
        const sigX1 = 25;
        const sigX2 = 95;
        this.doc.setDrawColor(0, 0, 0);
        this.doc.setLineWidth(0.4);
        this.doc.line(sigX1, footerY, sigX2, footerY);
        this.doc.setFontSize(10);
        this.doc.setTextColor(40, 40, 40);
        this.doc.text('Podpis dodávateľa', (sigX1 + sigX2) / 2, footerY + 6, { align: 'center' });

        // QR Code — right side, same row as signature
        if (data.supplier.iban) {
            const qrDataUrl = await this.generatePaymentQR(data, total);
            if (qrDataUrl) {
                const qrSize = 38;
                const qrX = 148;
                const qrY = y + 8;

                this.doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

                this.doc.setFontSize(7);
                this.doc.setTextColor(120, 120, 120);
                this.doc.text('pay by square', qrX + qrSize / 2, qrY + qrSize + 4, { align: 'center' });
                this.doc.setFontSize(6);
                this.doc.text('QR platba · SEPA Credit Transfer', qrX + qrSize / 2, qrY + qrSize + 8, { align: 'center' });
            }
        }

        return this.doc;
    }

    /**
     * Generate a payment QR code using the Slovak "PAY by square" standard.
     * This format is recognized by Slovak banking apps (mBank, Tatra banka, SLSP, etc.)
     * Returns a PNG data URL so jsPDF can embed it correctly.
     */
    async generatePaymentQR(data, total) {
        try {
            // Wait for the PayBySquare module to be available
            if (!window.PayBySquare) {
                console.warn('PayBySquare module not loaded yet');
                return null;
            }

            const payBySquareString = await window.PayBySquare.generatePayBySquareString(data, total);
            if (!payBySquareString) {
                console.warn('Failed to generate PAY by square string');
                return null;
            }

            // Generate QR code as GIF data URL, then convert to PNG for jsPDF
            const gifDataUrl = window.PayBySquare.generateQRCodeFromString(payBySquareString, 8);
            if (!gifDataUrl) {
                console.warn('Failed to generate QR code image');
                return null;
            }

            return await window.PayBySquare.convertGifToPng(gifDataUrl);
        } catch (e) {
            console.warn('QR code generation failed:', e);
            return null;
        }
    }

    /**
     * Format price with Slovak locale
     */
    formatPrice(price) {
        const num = parseFloat(price) || 0;
        return num.toFixed(2).replace('.', ',');
    }

    /**
     * Download the PDF
     */
    download(filename) {
        if (this.doc) {
            this.doc.save(filename);
        }
    }

    /**
     * Get PDF as data URL for preview
     */
    getDataUrl() {
        if (this.doc) {
            return this.doc.output('dataurlstring');
        }
        return null;
    }
}

// Export for use in app.js
window.PDFGenerator = PDFGenerator;
