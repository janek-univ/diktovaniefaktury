/**
 * PAY by square QR Code Encoder
 * 
 * Implements the Slovak "PAY by square" standard for QR code payments.
 * This format is recognized by Slovak banking apps (mBank, Tatra banka, SLSP, etc.)
 * 
 * The encoding process:
 * 1. Serialize payment data into tab-separated string
 * 2. Compute CRC32 checksum and prepend it (4 bytes)
 * 3. LZMA compress the CRC32+payload (with dictionary size 2^17)
 * 4. Strip the 13-byte LZMA header
 * 5. Build bysquare header (2 bytes) + payload length (2 bytes) + LZMA body
 * 6. Base32hex encode the final result
 * 
 * Uses the 'bysquare' npm package via esm.sh CDN for browser compatibility.
 */

// Cache the module so we only load it once
let bysquareModule = null;

/**
 * Load the bysquare module from esm.sh CDN
 */
async function loadBysquare() {
    if (bysquareModule) return bysquareModule;

    try {
        bysquareModule = await import('https://esm.sh/bysquare@3.2.0');
        console.log('bysquare module loaded successfully');
        return bysquareModule;
    } catch (e) {
        console.error('Failed to load bysquare module:', e);
        return null;
    }
}

/**
 * Remove diacritics from a string (Slovak characters → ASCII)
 * Many banking apps don't support diacritics well in QR codes
 */
function removeDiacritics(str) {
    if (!str) return str;
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Format a date string (DD.MM.YYYY or YYYY-MM-DD) to YYYYMMDD format
 * required by the pay by square specification
 */
function formatDateForBySquare(dateStr) {
    if (!dateStr) return undefined;

    // Handle DD.MM.YYYY format (Slovak locale)
    const dotMatch = dateStr.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (dotMatch) {
        const day = dotMatch[1].padStart(2, '0');
        const month = dotMatch[2].padStart(2, '0');
        const year = dotMatch[3];
        return `${year}${month}${day}`;
    }

    // Handle YYYY-MM-DD format
    const dashMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dashMatch) {
        return `${dashMatch[1]}${dashMatch[2]}${dashMatch[3]}`;
    }

    return undefined;
}

/**
 * Generate a "PAY by square" encoded string from invoice data
 * 
 * @param {Object} data - Invoice data
 * @param {number} total - Total amount to pay
 * @returns {Promise<string|null>} - Base32hex encoded pay by square string, or null on failure
 */
async function generatePayBySquareString(data, total) {
    const bysquare = await loadBysquare();
    if (!bysquare) {
        console.error('bysquare module not available');
        return null;
    }

    try {
        const iban = (data.supplier.iban || '').replace(/\s/g, '');
        if (!iban) return null;

        const amount = parseFloat(total) || 0;
        const name = removeDiacritics((data.supplier.name || '').substring(0, 70));
        const vs = (data.variableSymbol || data.invoiceNumber || '').substring(0, 10);
        const ks = (data.constantSymbol || '').substring(0, 4);
        const ss = (data.specificSymbol || '').substring(0, 10);
        const note = removeDiacritics(`Faktura ${data.invoiceNumber || vs}`.substring(0, 140));
        const dueDate = formatDateForBySquare(data.dueDate);

        // Build the DataModel according to bysquare specification
        const model = {
            invoiceId: data.invoiceNumber || vs,
            payments: [{
                type: 1,  // PaymentOrder
                amount: amount,
                currencyCode: 'EUR',
                paymentDueDate: dueDate,
                variableSymbol: vs,
                constantSymbol: ks,
                specificSymbol: ss,
                originatorsReferenceInformation: '',
                paymentNote: note,
                bankAccounts: [{
                    iban: iban,
                    bic: ''
                }],
                beneficiary: {
                    name: name,
                    street: removeDiacritics(data.supplier.street || ''),
                    city: removeDiacritics(data.supplier.city || '')
                }
            }]
        };

        // Encode using the bysquare library
        // deburr: false because we already removed diacritics
        // validate: false to be more lenient
        // version: 0 is incredibly important for compatibility with mBank and others (v1.0.0)
        const encoded = bysquare.encode(model, {
            deburr: false,
            validate: false,
            version: 0
        });

        console.log('PAY by square string generated successfully, length:', encoded.length);
        return encoded;
    } catch (e) {
        console.error('PAY by square encoding failed:', e);
        return null;
    }
}

/**
 * Generate a QR code data URL from a pay by square string
 * 
 * @param {string} payBySquareString - The encoded pay by square string
 * @param {number} cellSize - Size of each QR cell in pixels
 * @returns {string|null} - Data URL of the QR code image, or null on failure
 */
function generateQRCodeFromString(payBySquareString, cellSize = 4) {
    if (!payBySquareString) return null;

    try {
        // Use UTF-8 encoding
        qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

        const qr = qrcode(0, 'M');
        qr.addData(payBySquareString);
        qr.make();

        return qr.createDataURL(cellSize, 0);
    } catch (e) {
        console.error('QR code image generation failed:', e);
        return null;
    }
}

/**
 * Generate a QR code img tag from a pay by square string
 * 
 * @param {string} payBySquareString - The encoded pay by square string
 * @param {number} cellSize - Size of each QR cell in pixels
 * @returns {string} - HTML img tag, or empty string on failure
 */
function generateQRCodeImgTag(payBySquareString, cellSize = 4) {
    if (!payBySquareString) return '';

    try {
        qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

        const qr = qrcode(0, 'M');
        qr.addData(payBySquareString);
        qr.make();

        return qr.createImgTag(cellSize, 0);
    } catch (e) {
        console.error('QR code img tag generation failed:', e);
        return '';
    }
}

/**
 * Convert a GIF data URL to PNG data URL via canvas
 * (needed for jsPDF which doesn't handle GIF well)
 * 
 * @param {string} gifDataUrl - GIF data URL
 * @returns {Promise<string|null>} - PNG data URL or null
 */
async function convertGifToPng(gifDataUrl) {
    try {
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
        console.error('GIF to PNG conversion failed:', e);
        return null;
    }
}

// Export to global scope
window.PayBySquare = {
    generatePayBySquareString,
    generateQRCodeFromString,
    generateQRCodeImgTag,
    convertGifToPng,
    loadBysquare
};
