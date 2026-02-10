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

        // Dates and payment info
        this.doc.setFillColor(245, 247, 250);
        this.doc.rect(20, y, 170, 20, 'F');

        y += 7;
        this.doc.setTextColor(60, 60, 60);
        this.doc.text(`Dátum vystavenia: ${data.invoiceDate}`, 25, y);
        this.doc.text(`Dátum splatnosti: ${data.dueDate}`, 100, y);

        y += 7;
        if (data.supplier.iban) {
            this.doc.text(`IBAN: ${data.supplier.iban}`, 25, y);
        }

        y += 15;

        // Items table header
        this.doc.setFillColor(79, 70, 229);
        this.doc.rect(20, y, 170, 10, 'F');

        this.doc.setTextColor(255, 255, 255);
        this.doc.setFontSize(10);
        y += 7;
        this.doc.text('Popis', 25, y);
        this.doc.text('Množstvo', 100, y);
        this.doc.text('Jedn. cena', 130, y);
        this.doc.text('Celkom', 165, y);

        y += 8;

        // Items
        this.doc.setTextColor(40, 40, 40);
        let total = 0;

        data.items.forEach((item, index) => {
            const itemTotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.price) || 0);
            total += itemTotal;

            // Alternate row colors
            if (index % 2 === 0) {
                this.doc.setFillColor(250, 250, 252);
                this.doc.rect(20, y - 5, 170, 10, 'F');
            }

            this.doc.text(item.description || '', 25, y);
            this.doc.text(`${item.quantity || 0} ${item.unit || 'ks'}`, 100, y);
            this.doc.text(`${this.formatPrice(item.price)} €`, 130, y);
            this.doc.text(`${this.formatPrice(itemTotal)} €`, 165, y);

            y += 10;
        });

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
            y += 10;
            const contact = [data.supplier.phone, data.supplier.email].filter(Boolean).join(' | ');
            this.doc.text(contact, 20, y);
        }

        // Bank info
        if (data.supplier.bank) {
            y += 5;
            this.doc.text(`Banka: ${data.supplier.bank}`, 20, y);
        }

        // QR Code for payment (EPC QR / SEPA Credit Transfer)
        if (data.supplier.iban) {
            const qrDataUrl = await this.generatePaymentQR(data, total);
            if (qrDataUrl) {
                const qrSize = 38;
                const qrX = 148;
                const qrY = y + 8;

                // Ensure QR code fits on the page
                const pageHeight = this.doc.internal.pageSize.height;
                const finalQrY = (qrY + qrSize + 20 > pageHeight) ? pageHeight - qrSize - 20 : qrY;

                this.doc.addImage(qrDataUrl, 'PNG', qrX, finalQrY, qrSize, qrSize);

                // Label below QR code
                this.doc.setFontSize(7);
                this.doc.setTextColor(120, 120, 120);
                this.doc.text('pay by square', qrX + qrSize / 2, finalQrY + qrSize + 4, { align: 'center' });
                this.doc.setFontSize(6);
                this.doc.text('QR platba · SEPA Credit Transfer', qrX + qrSize / 2, finalQrY + qrSize + 8, { align: 'center' });
            }
        }

        return this.doc;
    }

    /**
     * Generate a payment QR code using EPC QR Code standard (EPC069-12).
     * Returns a PNG data URL (converted from the library's GIF output via canvas)
     * so jsPDF can embed it correctly.
     */
    async generatePaymentQR(data, total) {
        try {
            const iban = (data.supplier.iban || '').replace(/\s/g, '');
            if (!iban) return null;

            const amount = (parseFloat(total) || 0).toFixed(2);
            const name = (data.supplier.name || '').substring(0, 70);
            const vs = data.invoiceNumber || '';
            const msg = (`Faktura ${vs}`).substring(0, 140);

            // EPC QR Code format (EPC069-12) - European Payments Council standard
            const lines = [
                'BCD',                  // Service Tag (fixed)
                '002',                  // Version
                '1',                    // Character set (1 = UTF-8)
                'SCT',                  // Identification (SEPA Credit Transfer)
                '',                     // BIC (optional, banks resolve from IBAN)
                name,                   // Beneficiary name (max 70 chars)
                iban,                   // Beneficiary IBAN
                `EUR${amount}`,         // Amount (EUR prefix + value)
                '',                     // Purpose code (optional)
                vs,                     // Structured reference (variable symbol)
                msg,                    // Unstructured reference (message)
                ''                      // Beneficiary to originator info
            ];

            const qrString = lines.join('\n');

            // Use UTF-8 encoding for proper diacritics
            qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

            const qr = qrcode(0, 'M');
            qr.addData(qrString);
            qr.make();

            // The library produces a GIF data URL.
            // Convert to PNG via canvas so jsPDF handles it correctly.
            const gifDataUrl = qr.createDataURL(8, 0);

            const img = await new Promise((resolve, reject) => {
                const i = new Image();
                i.onload = () => resolve(i);
                i.onerror = reject;
                i.src = gifDataUrl;
            });

            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);

            return canvas.toDataURL('image/png');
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
