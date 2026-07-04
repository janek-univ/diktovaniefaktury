import { encode } from 'bysquare';

const model = {
    invoiceId: '20260001',
    payments: [{
        type: 1, // PaymentOrder
        amount: 25.50,
        currencyCode: 'EUR',
        paymentDueDate: '20260228',
        variableSymbol: '20260001',
        paymentNote: 'Faktura 20260001',
        bankAccounts: [{
            iban: 'SK1234567890123456789012',
            bic: ''
        }],
        beneficiary: {
            name: 'Jan Novak',
            street: 'Hlavna 1',
            city: 'Bratislava'
        }
    }]
};

try {
    const encoded = encode(model, { deburr: false, validate: false });
    console.log('Encoded:', encoded);
} catch (e) {
    console.error('Error:', e);
}
