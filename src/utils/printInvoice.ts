import { escapeHtml } from './sanitize';

type InvoicePrintData = {
    invoiceNo: string;
    issuedAt: string;
    period: string;
    amount: number;
    status: string;
    serviceName?: string;
    providerName?: string;
    subCity?: string;
    woreda?: string;
    txId?: string;
    paymentMethod?: string;
    payToName?: string;
    payToPhone?: string;
    currencyLabel?: string;
    vatRate?: number;
};

export const openInvoicePrintWindow = (data: InvoicePrintData) => {
    const win = window.open('', '_blank', 'width=900,height=1200');
    if (!win) return;

    const locationLine = [data.subCity, data.woreda].filter(Boolean).join(', ');
    const safe = (value?: string) => escapeHtml(value || '—');
    const currency = data.currencyLabel || 'Br';
    const vatRate = typeof data.vatRate === 'number' ? data.vatRate : 0.15;
    const vatAmount = Math.round((data.amount * vatRate + Number.EPSILON) * 100) / 100;
    const totalAmount = Math.round((data.amount + vatAmount + Number.EPSILON) * 100) / 100;
    const body = `
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(data.invoiceNo)}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    body { font-family: Arial, sans-serif; color: #111827; }
    .header { display: flex; justify-content: space-between; align-items: baseline; }
    .title { font-size: 28px; font-weight: 700; letter-spacing: 0.5px; }
    .muted { color: #6b7280; font-size: 12px; }
    .section { margin-top: 24px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .box { border: 1px solid #e5e7eb; padding: 12px 14px; border-radius: 8px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; font-size: 14px; }
    th { background: #f9fafb; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; }
    .total { font-size: 18px; font-weight: 700; }
    .footer { margin-top: 28px; font-size: 12px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="header">
    <div class="title">Invoice</div>
    <div class="muted">Issued: ${escapeHtml(data.issuedAt)}</div>
  </div>
  <div class="section grid">
    <div class="box">
      <div class="muted">Service Provider</div>
      <div style="font-weight:700; margin-top:6px;">${safe(data.providerName)}</div>
      <div class="muted" style="margin-top:6px;">${safe(locationLine)}</div>
    </div>
    <div class="box">
      <div class="muted">Invoice Details</div>
      <div style="margin-top:6px;">Invoice No: <strong>${escapeHtml(data.invoiceNo)}</strong></div>
      <div>Period: <strong>${escapeHtml(data.period)}</strong></div>
      <div>Status: <strong>${escapeHtml(data.status)}</strong></div>
    </div>
  </div>
  <div class="section box">
    <div class="muted">Service</div>
    <div style="font-size:16px; font-weight:700; margin-top:6px;">${safe(data.serviceName)}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th>Amount (${escapeHtml(currency)})</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Monthly subscription fee (${safe(data.serviceName)} • ${escapeHtml(data.period)})</td>
        <td>${data.amount} ${escapeHtml(currency)}</td>
      </tr>
      <tr>
        <td>VAT (${Math.round(vatRate * 100)}%)</td>
        <td>${vatAmount} ${escapeHtml(currency)}</td>
      </tr>
      <tr>
        <td class="total">Total</td>
        <td class="total">${totalAmount} ${escapeHtml(currency)}</td>
      </tr>
    </tbody>
  </table>
  <div class="section grid">
    <div class="box">
      <div class="muted">Payment Method</div>
      <div style="margin-top:6px; font-weight:700;">${safe(data.paymentMethod)}</div>
    </div>
    <div class="box">
      <div class="muted">Transaction ID</div>
      <div style="margin-top:6px; font-weight:700;">${safe(data.txId)}</div>
    </div>
  </div>
  <div class="section box">
    <div class="muted">Payment Details</div>
    <div style="margin-top:6px; font-weight:700;">Chapa Payment Gateway</div>
    <div style="margin-top:4px;">Ref: ${safe(data.txId)}</div>
  </div>
  <div class="footer">
    This invoice is generated for subscription services. Please keep a copy for your records.
  </div>
  <script>window.onload = () => window.print();</script>
</body>
</html>
    `;

    win.document.open();
    win.document.write(body);
    win.document.close();
};
