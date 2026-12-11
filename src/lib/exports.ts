import { jsPDF } from 'jspdf';
import type { Product, Sale, StoreSettings } from '../types/pos';
import {
  formatDateTimeUz,
  formatUZS,
  PAYMENT_METHOD_LABELS,
  type FinancialSummary,
  type ReportPeriod,
} from './validation';

function asciiSafe(text: string): string {
  return text
    .replace(/‘|’|ʻ|`/g, "'")
    .replace(/“|”/g, '"')
    .replace(/–|—/g, '-')
    .replace(/[^\x20-\x7E]/g, (ch) => {
      const map: Record<string, string> = {
        'o‘': "o'",
        'g‘': "g'",
        'O‘': "O'",
        'G‘': "G'",
      };
      return map[ch] || '?';
    });
}

export function downloadReceiptPDF(sale: Sale, store: StoreSettings): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, 180 + sale.items.length * 10],
  });

  let y = 10;
  const line = (text: string, size = 9, bold = false, align: 'left' | 'center' | 'right' = 'left') => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const x = align === 'center' ? 40 : align === 'right' ? 74 : 6;
    doc.text(asciiSafe(text), x, y, { align });
    y += size * 0.52;
  };

  line(store.name, 12, true, 'center');
  if (store.address) line(store.address, 8, false, 'center');
  if (store.phone) line(`Tel: ${store.phone}`, 8, false, 'center');
  y += 2;
  line('----------------------------------------', 8, false, 'center');
  line(`Chek: ${sale.receiptNumber}`, 9, true);
  line(`Sana: ${formatDateTimeUz(sale.createdAt)}`, 8);
  line(`Kassir: ${sale.cashierName}`, 8);
  if (sale.customerName) line(`Mijoz: ${sale.customerName}`, 8);
  line('----------------------------------------', 8, false, 'center');

  for (const item of sale.items) {
    line(item.name.slice(0, 34), 8.5, true);
    const qtyLine = `${item.quantity} x ${formatUZS(item.unitPrice)}${item.discountPercent > 0 ? ` (-${item.discountPercent}%)` : ''}`;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(asciiSafe(qtyLine), 6, y);
    doc.text(asciiSafe(formatUZS(item.lineTotal)), 74, y, { align: 'right' });
    y += 4.5;
  }

  line('----------------------------------------', 8, false, 'center');
  doc.setFontSize(8.5);
  doc.text('Oraliq summa:', 6, y);
  doc.text(asciiSafe(formatUZS(sale.subtotal)), 74, y, { align: 'right' });
  y += 4.5;

  if (sale.discountAmount > 0) {
    doc.text('Chegirma:', 6, y);
    doc.text(asciiSafe(`-${formatUZS(sale.discountAmount)}`), 74, y, { align: 'right' });
    y += 4.5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('JAMI TO‘LOV:', 6, y);
  doc.text(asciiSafe(formatUZS(sale.totalAmount)), 74, y, { align: 'right' });
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  line(`Usul: ${PAYMENT_METHOD_LABELS[sale.paymentMethod]}`, 8);
  if (sale.cashPaid > 0) line(`Naqd qabul: ${formatUZS(sale.cashPaid)}`, 8);
  if (sale.cardPaid > 0) line(`Karta (qayd): ${formatUZS(sale.cardPaid)}`, 8);
  if (sale.changeAmount > 0) line(`Qaytim: ${formatUZS(sale.changeAmount)}`, 8);
  y += 2;
  line('----------------------------------------', 8, false, 'center');
  if (store.receiptFooter) {
    const wrapped = doc.splitTextToSize(asciiSafe(store.receiptFooter), 66);
    doc.setFontSize(7.5);
    doc.text(wrapped, 40, y, { align: 'center' });
  }

  doc.save(`Chek_${sale.receiptNumber}.pdf`);
}

export function downloadReportCSV(
  sales: Sale[],
  products: Product[],
  summary: FinancialSummary,
  period: ReportPeriod
): void {
  const periodLabels: Record<ReportPeriod, string> = {
    today: 'Bugun',
    week: 'Haftalik',
    month: 'Oylik',
    all: 'Barcha davr',
  };

  const rows: string[][] = [
    ['Smart Kassir Moliyaviy Hisoboti', periodLabels[period]],
    ['Yaratilgan vaqt', new Date().toLocaleString('uz-UZ')],
    [],
    ['Ko‘rsatkich', 'Qiymat (UZS)'],
    ['Yalpi savdo tushumi', String(summary.grossSales)],
    ['Qaytarishlar summasi', String(summary.returnsTotal)],
    ['Sof savdo tushumi', String(summary.netSales)],
    ['Sotilgan mahsulotlar tannarxi', String(summary.netCogs)],
    ['Yalpi foyda', String(summary.grossProfit)],
    ['Kiritilgan xarajatlar', String(summary.expensesTotal)],
    ['Taxminiy sof foyda (soliqlarsiz)', String(summary.estimatedNetProfit)],
    ['Savdolar soni', String(summary.salesCount)],
    ['Ombor qiymati (tannarx)', String(summary.inventoryCostValue)],
    ['Ombor qiymati (sotuv narxi)', String(summary.inventoryRetailValue)],
    [],
    ['Chek raqami', 'Sana', 'Kassir', 'Mijoz', 'To‘lov usuli', 'Jami summa', 'Tannarx', 'Holat'],
    ...sales.map((s) => [
      s.receiptNumber,
      formatDateTimeUz(s.createdAt),
      s.cashierName,
      s.customerName || 'Oddiy xaridor',
      PAYMENT_METHOD_LABELS[s.paymentMethod],
      String(s.totalAmount),
      String(s.totalCost),
      s.status,
    ]),
    [],
    ['Ombor qoldig‘i', 'SKU', 'Kategoriya', 'Qoldiq', 'Xarid narxi', 'Sotuv narxi'],
    ...products.map((p) => [
      p.name,
      p.sku,
      p.categoryName,
      String(p.stock),
      String(p.costPrice),
      String(p.salePrice),
    ]),
  ];

  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const csvContent = '\uFEFF' + rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SmartKassir_Hisobot_${period}_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadReportPDF(
  store: StoreSettings,
  summary: FinancialSummary,
  period: ReportPeriod,
  topProducts: Array<{ name: string; qty: number; revenue: number }>
): void {
  const periodLabels: Record<ReportPeriod, string> = {
    today: 'Bugungi',
    week: 'Haftalik',
    month: 'Oylik',
    all: 'Umumiy',
  };

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(asciiSafe(`${store.name} - ${periodLabels[period]} Hisobot`), 16, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(asciiSafe(`Sana: ${new Date().toLocaleString('uz-UZ')} | Valyuta: UZS`), 16, y);
  y += 10;

  const metrics: Array<[string, string]> = [
    ['Yalpi savdo tushumi', formatUZS(summary.grossSales)],
    ['Qaytarilgan mahsulotlar', formatUZS(summary.returnsTotal)],
    ['Sof savdo tushumi', formatUZS(summary.netSales)],
    ['Sotilgan tovarlar tannarxi', formatUZS(summary.netCogs)],
    ['Yalpi foyda', formatUZS(summary.grossProfit)],
    ['Do‘kon xarajatlari', formatUZS(summary.expensesTotal)],
    ['Taxminiy sof foyda (soliqlarsiz)', formatUZS(summary.estimatedNetProfit)],
    ['Savdolar soni', `${summary.salesCount} ta`],
    ['Ombor qiymati (tannarx bo‘yicha)', formatUZS(summary.inventoryCostValue)],
    ['Ombor qiymati (sotuv narxi bo‘yicha)', formatUZS(summary.inventoryRetailValue)],
  ];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Moliyaviy ko‘rsatkichlar', 16, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  for (const [label, val] of metrics) {
    doc.text(asciiSafe(label), 16, y);
    doc.text(asciiSafe(val), 194, y, { align: 'right' });
    y += 6;
  }

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Eng ko‘p sotilgan mahsulotlar', 16, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (topProducts.length === 0) {
    doc.text('Ushbu davrda sotuvlar mavjud emas.', 16, y);
    y += 6;
  } else {
    for (const tp of topProducts.slice(0, 12)) {
      doc.text(asciiSafe(`${tp.name.slice(0, 48)} (${tp.qty} dona)`), 16, y);
      doc.text(asciiSafe(formatUZS(tp.revenue)), 194, y, { align: 'right' });
      y += 5.5;
    }
  }

  y += 8;
  doc.setFontSize(8.5);
  const note =
    'Eslatma: Taxminiy sof foyda tushumdan mahsulot tannarxi va kiritilgan xarajatlar ayirilgan holda hisoblangan. Soliqlar va boshqa moliyaviy majburiyatlar hisobga olinmagan.';
  doc.text(doc.splitTextToSize(asciiSafe(note), 178), 16, y);

  doc.save(`SmartKassir_Hisobot_${period}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
