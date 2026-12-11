import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Info } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { downloadReportCSV, downloadReportPDF } from '../lib/exports';
import {
  calculateFinancialSummary,
  formatUZS,
  isWithinPeriod,
  PAYMENT_METHOD_LABELS,
  type ReportPeriod,
} from '../lib/validation';
import type { PaymentMethod } from '../types/pos';

export function ReportsView() {
  const { store, products, sales, returns, expenses } = useStore();
  const [period, setPeriod] = useState<ReportPeriod>('month');

  const todaySummary = useMemo(
    () => calculateFinancialSummary(sales, returns, expenses, products, 'today'),
    [sales, returns, expenses, products]
  );
  const weekSummary = useMemo(
    () => calculateFinancialSummary(sales, returns, expenses, products, 'week'),
    [sales, returns, expenses, products]
  );
  const monthSummary = useMemo(
    () => calculateFinancialSummary(sales, returns, expenses, products, 'month'),
    [sales, returns, expenses, products]
  );

  const activeSummary = useMemo(
    () => calculateFinancialSummary(sales, returns, expenses, products, period),
    [sales, returns, expenses, products, period]
  );

  const periodSales = useMemo(
    () => sales.filter((s) => s.status !== 'voided' && isWithinPeriod(s.createdAt, period)),
    [sales, period]
  );

  const productBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { productId: string; name: string; sku: string; qty: number; revenue: number; cost: number }
    >();
    for (const sale of periodSales) {
      for (const item of sale.items) {
        const netQty = Math.max(0, item.quantity - (item.returnedQuantity || 0));
        if (netQty <= 0) continue;
        const unitEff = Math.round(item.lineTotal / item.quantity);
        const rev = unitEff * netQty;
        const cost = item.unitCost * netQty;
        const prev = map.get(item.productId);
        if (prev) {
          prev.qty += netQty;
          prev.revenue += rev;
          prev.cost += cost;
        } else {
          map.set(item.productId, {
            productId: item.productId,
            name: item.name,
            sku: item.sku,
            qty: netQty,
            revenue: rev,
            cost,
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [periodSales]);

  const paymentBreakdown = useMemo(() => {
    const totals: Record<PaymentMethod, number> = {
      cash: 0,
      card_recorded: 0,
      transfer_recorded: 0,
      mixed: 0,
    };
    for (const s of periodSales) {
      totals[s.paymentMethod] += Math.max(0, s.totalAmount - s.returnedAmount);
    }
    const maxVal = Math.max(1, ...Object.values(totals));
    return (Object.keys(totals) as PaymentMethod[]).map((method) => ({
      method,
      label: PAYMENT_METHOD_LABELS[method],
      amount: totals[method],
      pct: Math.round((totals[method] / maxVal) * 100),
    }));
  }, [periodSales]);

  return (
    <div className="space-y-6">
      {/* Header & Export */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-white tracking-tight">
            Moliyaviy va savdo hisobotlari
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Tushum, tannarx, xarajatlar, taxminiy foyda va ombor qiymati tahlili
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#0B1221] border border-slate-800 rounded-lg">
            {(
              [
                ['today', 'Bugun'],
                ['week', 'Haftalik'],
                ['month', 'Oylik'],
                ['all', 'Barchasi'],
              ] as Array<[ReportPeriod, string]>
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPeriod(k)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                  period === k
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => downloadReportCSV(periodSales, products, activeSummary, period)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-100 text-xs font-semibold whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            CSV eksport
          </button>

          <button
            type="button"
            onClick={() =>
              downloadReportPDF(store, activeSummary, period, productBreakdown)
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            PDF eksport
          </button>
        </div>
      </div>

      {/* Explicit Tax Disclaimer */}
      <div className="p-4 rounded-xl bg-[#0B1221] border border-sky-500/30 flex items-start gap-3">
        <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          <strong className="text-white">Moliyaviy eslatma:</strong> Taxminiy sof foyda faqat savdo tushumidan qaytarishlar, sotilgan mahsulotlar tannarxi va tizimga kiritilgan do‘kon xarajatlari ayirilgan holda hisoblanadi. Soliqlar va boshqa majburiy to‘lovlar ushbu hisob-kitobga kiritilmagan.
        </p>
      </div>

      {/* Quick comparison strip: Bugungi / Haftalik / Oylik */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Bugungi sof savdo</div>
          <div className="text-xl font-mono font-bold text-white tabular-nums">
            {formatUZS(todaySummary.netSales)}
          </div>
          <div className="text-xs text-slate-400 font-mono">
            {todaySummary.salesCount} ta savdo · Foyda: {formatUZS(todaySummary.estimatedNetProfit)}
          </div>
        </div>
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Haftalik sof savdo (7 kun)</div>
          <div className="text-xl font-mono font-bold text-white tabular-nums">
            {formatUZS(weekSummary.netSales)}
          </div>
          <div className="text-xs text-slate-400 font-mono">
            {weekSummary.salesCount} ta savdo · Foyda: {formatUZS(weekSummary.estimatedNetProfit)}
          </div>
        </div>
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Oylik sof savdo</div>
          <div className="text-xl font-mono font-bold text-sky-400 tabular-nums">
            {formatUZS(monthSummary.netSales)}
          </div>
          <div className="text-xs text-slate-400 font-mono">
            {monthSummary.salesCount} ta savdo · Foyda: {formatUZS(monthSummary.estimatedNetProfit)}
          </div>
        </div>
      </div>

      {/* Profit Waterfall & Payment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#0B1221] border border-slate-800/90 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-display font-semibold text-white">
            Foyda va zarar tuzilmasi (tanlangan davr)
          </h3>

          <div className="divide-y divide-slate-800/70 text-sm">
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-300">Yalpi savdo tushumi ({activeSummary.salesCount} ta chek)</span>
              <span className="font-mono font-semibold text-white">{formatUZS(activeSummary.grossSales)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400">Qaytarilgan mahsulotlar ({activeSummary.returnsCount} ta)</span>
              <span className="font-mono text-amber-400">-{formatUZS(activeSummary.returnsTotal)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-200 font-medium">Sof savdo tushumi</span>
              <span className="font-mono font-bold text-sky-400">{formatUZS(activeSummary.netSales)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400">Sotilgan mahsulotlar tannarxi</span>
              <span className="font-mono text-slate-300">-{formatUZS(activeSummary.netCogs)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-200 font-medium">Yalpi foyda (savdo marjasi)</span>
              <span className="font-mono font-semibold text-white">{formatUZS(activeSummary.grossProfit)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400">Do‘kon operatsion xarajatlari</span>
              <span className="font-mono text-red-400">-{formatUZS(activeSummary.expensesTotal)}</span>
            </div>
            <div className="pt-3 flex justify-between items-baseline">
              <span className="text-base font-bold text-white">Taxminiy sof foyda (soliqlarsiz)</span>
              <span
                className={`text-xl font-mono font-bold ${
                  activeSummary.estimatedNetProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatUZS(activeSummary.estimatedNetProfit)}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0B1221] border border-slate-800/90 rounded-xl p-6 space-y-5">
          <h3 className="text-base font-display font-semibold text-white">
            To‘lov usullari va ombor qiymati
          </h3>

          <div className="space-y-3">
            {paymentBreakdown.map((item) => (
              <div key={item.method} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{item.label}</span>
                  <span className="font-mono text-slate-200 font-semibold">
                    {formatUZS(item.amount)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#050A14] overflow-hidden">
                  <div
                    className="h-full bg-sky-500 rounded-full"
                    style={{ width: `${item.amount > 0 ? Math.max(4, item.pct) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Ombor qiymati (xarid narxida):</span>
              <span className="font-mono font-semibold text-white">
                {formatUZS(activeSummary.inventoryCostValue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Ombor qiymati (sotuv narxida):</span>
              <span className="font-mono font-semibold text-sky-400">
                {formatUZS(activeSummary.inventoryRetailValue)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sales by product table */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800">
          <h3 className="text-base font-display font-semibold text-white">
            Mahsulotlar bo‘yicha sotuvlar
          </h3>
        </div>
        {productBreakdown.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Tanlangan davrda mahsulot sotuvlari mavjud emas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-3 px-6 font-medium">Mahsulot</th>
                  <th className="py-3 px-4 font-medium">SKU</th>
                  <th className="py-3 px-4 font-medium text-right">Sotilgan miqdor</th>
                  <th className="py-3 px-4 font-medium text-right">Tushum</th>
                  <th className="py-3 px-4 font-medium text-right">Tannarx</th>
                  <th className="py-3 px-6 font-medium text-right">Marja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {productBreakdown.map((row) => (
                  <tr key={row.productId} className="hover:bg-slate-800/30">
                    <td className="py-3 px-6 font-medium text-slate-100">{row.name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-400">{row.sku}</td>
                    <td className="py-3 px-4 text-right font-mono text-white">{row.qty} dona</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-sky-300">
                      {formatUZS(row.revenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-400">
                      {formatUZS(row.cost)}
                    </td>
                    <td className="py-3 px-6 text-right font-mono font-semibold text-emerald-400">
                      {formatUZS(row.revenue - row.cost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
