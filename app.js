/**
 * Main Application Logic
 * Handles UI, data management, and invoice generation
 */

class InvoiceApp {
    constructor() {
        this.settings = this.loadSettings();
        this.invoiceCounter = this.loadInvoiceCounter();
        this.items = [];
        this.pdfGenerator = new PDFGenerator();

        this.init();
    }

    init() {
        this.setupTabs();
        this.setupSettingsForm();
        this.setupInvoiceForm();
        this.setupCustomerType();
        this.setupItemManagement();
        this.setupPreview();
        this.setupPDFGeneration();

        // Set initial dates
        this.setDefaultDates();

        // Generate invoice number
        this.generateInvoiceNumber();

        // Add first item
        this.addItem();
    }

    // === Storage Methods ===

    loadSettings() {
        const saved = localStorage.getItem('invoiceSettings');
        return saved ? JSON.parse(saved) : {};
    }

    saveSettings(settings) {
        localStorage.setItem('invoiceSettings', JSON.stringify(settings));
        this.settings = settings;
    }

    loadInvoiceCounter() {
        const saved = localStorage.getItem('invoiceCounter');
        if (saved) {
            const data = JSON.parse(saved);
            const currentYear = new Date().getFullYear();
            // Reset counter if it's a new year
            if (data.year !== currentYear) {
                return { year: currentYear, count: 1 };
            }
            return data;
        }
        return { year: new Date().getFullYear(), count: 1 };
    }

    saveInvoiceCounter() {
        localStorage.setItem('invoiceCounter', JSON.stringify(this.invoiceCounter));
    }

    // === Tab Navigation ===

    setupTabs() {
        const navBtns = document.querySelectorAll('.nav-btn');
        const tabs = document.querySelectorAll('.tab-content');

        navBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tabId = btn.dataset.tab;

                // Update buttons
                navBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // Update tabs
                tabs.forEach(tab => {
                    tab.classList.toggle('hidden', tab.id !== tabId);
                });
            });
        });
    }

    // === Settings Form ===

    setupSettingsForm() {
        const form = document.getElementById('settings-form');

        // Load saved settings into form
        const fields = ['my-name', 'my-ico', 'my-dic', 'my-street', 'my-city', 'my-zip', 'my-iban', 'my-bank', 'my-phone', 'my-email'];

        fields.forEach(field => {
            const input = document.getElementById(field);
            const key = field.replace('my-', '');
            if (input && this.settings[key]) {
                input.value = this.settings[key];
            }
        });

        // Save settings on submit
        form.addEventListener('submit', (e) => {
            e.preventDefault();

            const settings = {};
            fields.forEach(field => {
                const input = document.getElementById(field);
                const key = field.replace('my-', '');
                settings[key] = input.value;
            });

            this.saveSettings(settings);

            // Show success message
            this.showNotification('Nastavenia boli uložené!');
        });
    }

    // === Invoice Form ===

    setupInvoiceForm() {
        // Set up invoice number field
        const invoiceNumber = document.getElementById('invoice-number');
        invoiceNumber.value = this.generateInvoiceNumber();

        // Defaults for new fields
        const variableInput = document.getElementById('variable-symbol');
        const constantInput = document.getElementById('constant-symbol');
        const deliveryInput = document.getElementById('delivery-date');
        const paymentInput = document.getElementById('payment-method');

        if (variableInput && !variableInput.value) variableInput.value = invoiceNumber.value;
        if (constantInput && !constantInput.value) constantInput.value = '0308';
        if (deliveryInput) deliveryInput.value = this.formatDateForInput(new Date());
        if (paymentInput && !paymentInput.value) paymentInput.value = 'Prevodom na účet (IBAN)';
        // Intro text for items
        const itemsIntro = document.getElementById('items-intro');
        if (itemsIntro && !itemsIntro.value) itemsIntro.value = 'Fakturujem vám nasledovné položky:';
    }

    generateInvoiceNumber() {
        const year = this.invoiceCounter.year;
        const count = String(this.invoiceCounter.count).padStart(4, '0');
        return `${year}${count}`;
    }

    incrementInvoiceCounter() {
        this.invoiceCounter.count++;
        this.saveInvoiceCounter();
    }

    setDefaultDates() {
        const today = new Date();
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 14); // 14 days default

        document.getElementById('invoice-date').value = this.formatDateForInput(today);
        document.getElementById('due-date').value = this.formatDateForInput(dueDate);
        const delivery = document.getElementById('delivery-date');
        if (delivery && !delivery.value) delivery.value = this.formatDateForInput(today);
    }

    formatDateForInput(date) {
        return date.toISOString().split('T')[0];
    }

    formatDateForDisplay(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('sk-SK');
    }

    // === Customer Type Toggle ===

    setupCustomerType() {
        const customerType = document.getElementById('customer-type');
        const legalFields = document.getElementById('legal-fields');

        customerType.addEventListener('change', () => {
            legalFields.classList.toggle('hidden', customerType.value !== 'legal');
        });
    }

    // === Invoice Items ===

    setupItemManagement() {
        const addBtn = document.getElementById('add-item');
        addBtn.addEventListener('click', () => this.addItem());
    }

    addItem() {
        const container = document.getElementById('invoice-items');
        const itemId = Date.now();

        const itemHtml = `
            <div class="invoice-item" data-item-id="${itemId}">
                <div class="form-row">
                    <div class="form-group voice-input">
                        <label>Popis</label>
                        <div class="input-with-mic">
                            <input type="text" class="item-description" placeholder="Popis položky">
                            <button type="button" class="mic-btn" data-target="item-desc-${itemId}">🎤</button>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Množstvo</label>
                        <input type="number" class="item-quantity" value="1" min="0" step="0.01">
                    </div>
                    <div class="form-group">
                        <label>Jednotka</label>
                        <select class="item-unit">
                            <option value="ks">ks</option>
                            <option value="hod">hod</option>
                            <option value="m">m</option>
                            <option value="m²">m²</option>
                            <option value="kg">kg</option>
                            <option value="l">l</option>
                        </select>
                    </div>
                    <div class="form-group voice-input">
                        <label>Cena/jedn. (€)</label>
                        <div class="input-with-mic">
                            <input type="number" class="item-price" placeholder="0.00" min="0" step="0.01">
                            <button type="button" class="mic-btn" data-target="item-price-${itemId}">🎤</button>
                        </div>
                    </div>
                    <button type="button" class="remove-item">×</button>
                </div>
            </div>
        `;

        container.insertAdjacentHTML('beforeend', itemHtml);

        // Setup remove button
        const itemElement = container.querySelector(`[data-item-id="${itemId}"]`);
        itemElement.querySelector('.remove-item').addEventListener('click', () => {
            itemElement.remove();
            this.updateTotal();
        });

        // Setup price/quantity change listeners
        itemElement.querySelectorAll('.item-quantity, .item-price').forEach(input => {
            input.addEventListener('input', () => this.updateTotal());
        });

        // Setup voice buttons for new item
        itemElement.querySelectorAll('.mic-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                // Check voiceInput at click time (not item creation time) to avoid race conditions
                if (!window.voiceInput) {
                    console.warn('Voice input not ready');
                    return;
                }

                const targetId = btn.dataset.target;

                // For item fields, we need to get the actual input
                let actualInput;
                if (targetId.includes('desc')) {
                    actualInput = itemElement.querySelector('.item-description');
                } else if (targetId.includes('price')) {
                    actualInput = itemElement.querySelector('.item-price');
                }

                if (actualInput) {
                    // Mark the field so the voice processor knows the type
                    if (targetId.includes('desc')) {
                        actualInput.dataset.voiceField = 'item-desc';
                    } else if (targetId.includes('price')) {
                        actualInput.dataset.voiceField = 'item-price';
                    }

                    // Pass the actual input element to voiceInput (avoids setting dynamic IDs)
                    window.voiceInput.toggleListening(actualInput, btn);
                }
            });
        });
    }

    updateTotal() {
        let total = 0;

        document.querySelectorAll('.invoice-item').forEach(item => {
            const qty = parseFloat(item.querySelector('.item-quantity').value) || 0;
            const price = parseFloat(item.querySelector('.item-price').value) || 0;
            total += qty * price;
        });

        document.getElementById('total-amount').textContent =
            total.toFixed(2).replace('.', ',') + ' €';
    }

    // === Preview ===

    setupPreview() {
        const previewBtn = document.getElementById('preview-btn');
        const modal = document.getElementById('preview-modal');
        const closeBtn = modal.querySelector('.close-modal');

        previewBtn.addEventListener('click', () => {
            this.showPreview();
            modal.classList.remove('hidden');
        });

        closeBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.add('hidden');
            }
        });
    }

    showPreview() {
        const data = this.collectInvoiceData();
        const preview = document.getElementById('invoice-preview');

        let itemsHtml = '';
        let total = 0;

        data.items.forEach(item => {
            const itemTotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.price) || 0);
            total += itemTotal;

            itemsHtml += `
                <tr>
                    <td>${item.description}</td>
                    <td>${item.quantity} ${item.unit}</td>
                    <td>${this.formatPrice(item.price)} €</td>
                    <td>${this.formatPrice(itemTotal)} €</td>
                </tr>
            `;
        });

        preview.innerHTML = `
            <div class="preview-header">
                <div class="preview-title">FAKTÚRA</div>
                <div>
                    <strong>Číslo:</strong> ${data.invoiceNumber}<br>
                    <strong>Variabilný symbol:</strong> ${data.variableSymbol || data.invoiceNumber}<br>
                    <strong>Dátum vystavenia:</strong> ${data.invoiceDate}<br>
                    <strong>Dátum dodania:</strong> ${data.deliveryDate || '—'}<br>
                    <strong>Splatnosť:</strong> ${data.dueDate}
                </div>
            </div>
            
            <div class="preview-parties">
                <div class="preview-party">
                    <h4>Dodávateľ</h4>
                    <p><strong>${data.supplier.name || '—'}</strong></p>
                    <p>${data.supplier.street || ''}</p>
                    <p>${[data.supplier.zip, data.supplier.city].filter(Boolean).join(' ')}</p>
                    ${data.supplier.ico ? `<p>IČO: ${data.supplier.ico}</p>` : ''}
                    ${data.supplier.dic ? `<p>DIČ: ${data.supplier.dic}</p>` : ''}
                    ${data.supplier.iban ? `<p>IBAN: ${data.supplier.iban}</p>` : ''}
                </div>
                <div class="preview-party">
                    <h4>Odberateľ</h4>
                    <p><strong>${data.customer.name || '—'}</strong></p>
                    <p>${data.customer.street || ''}</p>
                    <p>${[data.customer.zip, data.customer.city].filter(Boolean).join(' ')}</p>
                    ${data.customer.ico ? `<p>IČO: ${data.customer.ico}</p>` : ''}
                    ${data.customer.dic ? `<p>DIČ: ${data.customer.dic}</p>` : ''}
                </div>
            </div>
            
            ${data.itemsIntro ? `<p style="margin:14px 0;font-weight:700;">${data.itemsIntro}</p>` : ''}
            <table class="preview-table">
                <thead>
                    <tr>
                        <th>Popis</th>
                        <th>Množstvo</th>
                        <th>Jedn. cena</th>
                        <th>Celkom</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHtml}
                </tbody>
            </table>
            
            <div class="preview-total">
                <strong>CELKOM K ÚHRADE: ${this.formatPrice(total)} €</strong>
            </div>
            
            <div class="preview-footer">
                <p><em>Nie som platca DPH.</em></p>
                    ${data.supplier.bank ? `<p>Banka: ${data.supplier.bank}</p>` : ''}
                    ${data.constantSymbol ? `<p>Konštantný symbol: ${data.constantSymbol}</p>` : ''}
                    ${data.paymentMethod ? `<p>Forma úhrady: ${data.paymentMethod}</p>` : ''}
                    <div style="margin-top:24px;display:flex;justify-content:flex-start;">
                        <div style="text-align:center;width:220px;">
                            <div style="border-bottom:1px solid #000;height:40px;margin-bottom:6px;"></div>
                            <div style="font-size:12px;color:#333;font-weight:700;">Podpis dodávateľa</div>
                        </div>
                    </div>
            </div>
            
            ${data.supplier.iban ? `<div class="preview-qr">${this.generatePreviewQR(data, total)}</div>` : ''}
        `;
    }

    /**
     * Generate QR code HTML for preview using PAY by square format
     * Returns a placeholder initially, then fills in the QR code asynchronously
     */
    generatePreviewQR(data, total) {
        const iban = (data.supplier.iban || '').replace(/\s/g, '');
        if (!iban) return '';

        // Return a container that will be filled asynchronously
        const containerId = 'preview-qr-container-' + Date.now();

        // Start async QR generation
        setTimeout(async () => {
            const container = document.getElementById(containerId);
            if (!container) return;

            try {
                if (!window.PayBySquare) {
                    container.innerHTML = '<p style="color:#f59e0b;font-size:11px;">QR modul sa načítava...</p>';
                    // Wait a bit for the module to load
                    await new Promise(resolve => setTimeout(resolve, 2000));
                }

                if (!window.PayBySquare) {
                    container.innerHTML = '<p style="color:#ef4444;font-size:11px;">QR modul nie je dostupný</p>';
                    return;
                }

                const payBySquareString = await window.PayBySquare.generatePayBySquareString(data, total);
                if (!payBySquareString) {
                    container.innerHTML = '<p style="color:#ef4444;font-size:11px;">Nepodarilo sa vygenerovať QR kód</p>';
                    return;
                }

                const imgTag = window.PayBySquare.generateQRCodeImgTag(payBySquareString, 4);
                if (!imgTag) {
                    container.innerHTML = '<p style="color:#ef4444;font-size:11px;">Chyba pri generovaní QR kódu</p>';
                    return;
                }

                container.innerHTML = `
                    ${imgTag}
                    <p style="font-size:11px;color:#555;margin-top:6px;font-weight:600;">pay by square</p>
                    <p style="font-size:10px;color:#999;margin-top:2px;">QR platba · Slovenský štandard</p>
                `;
            } catch (e) {
                console.warn('Preview QR generation failed:', e);
                container.innerHTML = '<p style="color:#ef4444;font-size:11px;">Chyba pri generovaní QR kódu</p>';
            }
        }, 100);

        return `
            <div id="${containerId}" style="text-align:center;margin-top:15px;">
                <p style="font-size:11px;color:#999;">Generujem QR kód...</p>
            </div>
        `;
    }

    // === PDF Generation ===

    setupPDFGeneration() {
        const generateBtn = document.getElementById('generate-pdf');

        generateBtn.addEventListener('click', async () => {
            const data = this.collectInvoiceData();

            // Validate
            if (!data.supplier.name) {
                this.showNotification('Najprv vyplňte údaje živnostníka v Nastaveniach!', 'warning');
                return;
            }

            if (!data.customer.name) {
                this.showNotification('Vyplňte meno odberateľa!', 'warning');
                return;
            }

            // Generate PDF (async for font loading)
            generateBtn.disabled = true;
            generateBtn.textContent = 'Generujem...';

            try {
                await this.pdfGenerator.generate(data);
                this.pdfGenerator.download(`faktura-${data.invoiceNumber}.pdf`);

                // Increment counter for next invoice
                this.incrementInvoiceCounter();
                document.getElementById('invoice-number').value = this.generateInvoiceNumber();

                this.showNotification('Faktúra bola vytvorená!', 'success');
            } catch (e) {
                console.error('PDF generation error:', e);
                this.showNotification('Chyba pri generovaní PDF', 'warning');
            } finally {
                generateBtn.disabled = false;
                generateBtn.textContent = 'Stiahnuť PDF';
            }
        });
    }

    // === Data Collection ===

    collectInvoiceData() {
        const items = [];

        document.querySelectorAll('.invoice-item').forEach(item => {
            items.push({
                description: item.querySelector('.item-description').value,
                quantity: item.querySelector('.item-quantity').value,
                unit: item.querySelector('.item-unit').value,
                price: item.querySelector('.item-price').value
            });
        });

        return {
            invoiceNumber: document.getElementById('invoice-number').value,
            variableSymbol: document.getElementById('variable-symbol') ? document.getElementById('variable-symbol').value : '',
            itemsIntro: document.getElementById('items-intro') ? document.getElementById('items-intro').value : '',
            invoiceDate: this.formatDateForDisplay(document.getElementById('invoice-date').value),
            deliveryDate: (document.getElementById('delivery-date') && document.getElementById('delivery-date').value) ? this.formatDateForDisplay(document.getElementById('delivery-date').value) : '',
            dueDate: this.formatDateForDisplay(document.getElementById('due-date').value),
            constantSymbol: document.getElementById('constant-symbol') ? document.getElementById('constant-symbol').value : '',
            paymentMethod: document.getElementById('payment-method') ? document.getElementById('payment-method').value : '',
            supplier: {
                name: this.settings.name || '',
                ico: this.settings.ico || '',
                dic: this.settings.dic || '',
                street: this.settings.street || '',
                city: this.settings.city || '',
                zip: this.settings.zip || '',
                iban: this.settings.iban || '',
                bank: this.settings.bank || '',
                phone: this.settings.phone || '',
                email: this.settings.email || ''
            },
            customer: {
                name: document.getElementById('customer-name').value,
                ico: document.getElementById('customer-ico').value,
                dic: document.getElementById('customer-dic').value,
                street: document.getElementById('customer-street').value,
                city: document.getElementById('customer-city').value,
                zip: document.getElementById('customer-zip').value
            },
            items: items
        };
    }

    // === Utilities ===

    formatPrice(price) {
        const num = parseFloat(price) || 0;
        return num.toFixed(2).replace('.', ',');
    }

    showNotification(message, type = 'success') {
        // Create notification element
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 25px;
            border-radius: 8px;
            color: white;
            font-weight: 600;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            background: ${type === 'success' ? '#10b981' : '#f59e0b'};
        `;
        notification.textContent = message;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
}

// Add fadeOut animation
const style = document.createElement('style');
style.textContent = `
    @keyframes fadeOut {
        from { opacity: 1; transform: translateX(0); }
        to { opacity: 0; transform: translateX(100px); }
    }
`;
document.head.appendChild(style);

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.invoiceApp = new InvoiceApp();
});
