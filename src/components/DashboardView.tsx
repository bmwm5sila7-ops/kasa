import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Package,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  calculateFinancialSummary,
  canAccessSection,
  formatDateTimeUz,
  formatUZS,
  PAYMENT_METHOD_LABELS,
  type ReportPeriod,
} from '../lib/validation';
import type { NavSection } from '../types/pos';

interface DashboardViewProps {
  onNavigate: (section: NavSection) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { session, products, sales, returns, expenses, seedCloudSampleCatalog } = useStore();
  const [period, setPeriod] = useState<ReportPeriod>('today');
  const [seeding, setSeeding] = useState(false);

  const summary = useMemo(
    () => calculateFinancialSummary(sales, returns, expenses, products, period),
    [sales, returns, expenses, products, period]
  );

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => p.stock <= p.minStock)
        .sort((a, b) => a.stock - b.stock)
        .slice(0, 6),
    [products]
  );

  // Last 7 days revenue vs cost chart data
  const dailySeries = useMemo(() => {
    const days: Array<{ label: string; dateKey: string; revenue: number; profit: number }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('uz-UZ', { weekday: 'short', day: 'numeric' });
      const daySales = sales.filter(
        (s) => s.status !== 'voided' && s.createdAt.slice(0, 10) === key
      );
      const rev = daySales.reduce((acc, s) => acc + s.totalAmount - s.returnedAmount, 0);
      const cogs = daySales.reduce((acc, s) => acc + s.totalCost, 0);
      days.push({ label, dateKey: key, revenue: rev, profit: Math.max(0, rev - cogs) });
    }
    return days;
  }, [sales]);

  const maxChartVal = Math.max(100000, ...dailySeries.map((d) => d.revenue));

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      await seedCloudSampleCatalog();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header row & Period tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-white tracking-tight">
            Boshqaruv paneli
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Savdo aylanmasi · Ombor holati · Kunlik ko‘rsatkichlar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#0B1221] border border-slate-800 rounded-lg">
            {(
              [
                ['today', 'Bugun'],
                ['week', '7 kun'],
                ['month', 'Shu oy'],
                ['all', 'Barchasi'],
              ] as Array<[ReportPeriod, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  period === key
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {session && canAccessSection(session.role, 'pos') && (
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="w-4 h-4" />
              Kassir oynasini ochish
            </button>
          )}
        </div>
      </div>

      {/* Empty cloud catalog onboarding prompt */}
      {products.length === 0 && session?.mode === 'firebase' && (session.role === 'admin' || session.role === 'warehouse') && (
        <div className="bg-[#0B1221] border border-sky-500/30 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-white">
              Do‘kon katalogingiz hozircha bo‘sh
            </h3>
            <p className="text-sm text-slate-400">
              Ishni tez boshlash uchun 8 ta tayyor namuna mahsulot va kategoriyani yuklashingiz yoki Mahsulotlar bo‘limidan o‘zingiz kiritishingiz mumkin.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedSample()}
            className="px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
          >
            {seeding ? 'Yuklanmoqda...' : 'Namuna katalogini yuklash'}
          </button>
        </div>
      )}

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Sof savdo tushumi</span>
            <Wallet className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-mono font-bold text-white tabular-nums">
            {formatUZS(summary.netSales)}
          </div>
          <div className="text-xs text-slate-400">
            Yalpi: <span className="font-mono text-slate-300">{formatUZS(summary.grossSales)}</span>
            {summary.returnsTotal > 0 && (
              <>
                {' · '}Qaytarish: <span className="font-mono text-amber-400">-{formatUZS(summary.returnsTotal)}</span>
              </>
            )}
          </div>
        </div>

        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Savdolar soni</span>
            <ShoppingCart className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-mono font-bold text-white tabular-nums">
            {summary.salesCount} ta
          </div>
          <div className="text-xs text-slate-400">
            O‘rtacha chek: <span className="font-mono text-slate-300">{formatUZS(summary.averageTicket)}</span>
          </div>
        </div>

        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Taxminiy sof foyda</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div
            className={`text-2xl font-mono font-bold tabular-nums ${
              summary.estimatedNetProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatUZS(summary.estimatedNetProfit)}
          </div>
          <div className="text-xs text-slate-400">
            Soliqlarsiz · Xarajatlar: <span className="font-mono text-slate-300">{formatUZS(summary.expensesTotal)}</span>
          </div>
        </div>

        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Ombor qiymati (tannarx)</span>
            <Package className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-mono font-bold text-white tabular-nums">
            {formatUZS(summary.inventoryCostValue)}
          </div>
          <div className="text-xs text-slate-400">
            Kam qoldiq: <span className="font-mono text-amber-400">{summary.lowStockCount}</span>
            {' · '}Tugagan: <span className="font-mono text-red-400">{summary.outOfStockCount}</span>
          </div>
        </div>
      </div>

      {/* Main grid: 7-day Chart + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#0B1221] border border-slate-800/90 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                So‘nggi 7 kunlik savdo dinamikasi
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Savdo tushumi (moviy) va yalpi foyda (yashil) · UZS
              </p>
            </div>
            {session && canAccessSection(session.role, 'reports') && (
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
              >
                Batafsil hisobot
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="h-56 flex items-end gap-3 pt-4 border-b border-slate-800/80 pb-2">
            {dailySeries.map((day) => {
              const revPct = Math.max(4, Math.round((day.revenue / maxChartVal) * 100));
              const profPct = Math.max(2, Math.round((day.profit / maxChartVal) * 100));
              return (
                <div key={day.dateKey} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <div className="text-[10px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    {formatUZS(day.revenue)}
                  </div>
                  <div className="w-full flex items-end justify-center gap-1 h-40">
                    <div
                      style={{ height: `${day.revenue > 0 ? revPct : 3}%` }}
                      className="w-4 sm:w-5 rounded-t bg-sky-500/85 group-hover:bg-sky-400 transition-colors"
                      title={`Tushum: ${formatUZS(day.revenue)}`}
                    />
                    <div
                      style={{ height: `${day.profit > 0 ? profPct : 2}%` }}
                      className="w-3 sm:w-4 rounded-t bg-emerald-500/75 group-hover:bg-emerald-400 transition-colors"
                      title={`Yalpi foyda: ${formatUZS(day.profit)}`}
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Low stock alert panel */}
        <div className="lg:col-span-5 bg-[#0B1221] border border-slate-800/90 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <h3 className="text-base font-display font-semibold text-white">
                Kam qolgan mahsulotlar
              </h3>
            </div>
            {session && canAccessSection(session.role, 'inventory') && (
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
              >
                Omborga o‘tish
              </button>
            )}
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              Barcha mahsulotlar minimal me’yordan yuqori qoldiqqa ega.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {lowStockProducts.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-100 truncate">{p.name}</div>
                    <div className="text-xs text-slate-400 font-mono">
                      {p.sku} · Min: {p.minStock} dona
                    </div>
                  </div>
                  <div
                    className={`text-xs font-mono font-semibold whitespace-nowrap shrink-0 ${
                      p.stock <= 0 ? 'text-red-400' : 'text-amber-400'
                    }`}
                  >
                    {p.stock <= 0 ? 'Tugagan (0)' : `Kam (${p.stock} dona)`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Sales table */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <h3 className="text-base font-display font-semibold text-white">So‘nggi savdolar</h3>
          {session && canAccessSection(session.role, 'sales') && (
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              Barcha savdolar
            </button>
          )}
        </div>

        {sales.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Hali savdolar amalga oshirilmagan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-3 px-6 font-medium">Chek №</th>
                  <th className="py-3 px-4 font-medium">Sana</th>
                  <th className="py-3 px-4 font-medium">Kassir</th>
                  <th className="py-3 px-4 font-medium">To‘lov usuli</th>
                  <th className="py-3 px-6 font-medium text-right">Summa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {sales.slice(0, 6).map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-6 font-mono font-medium text-sky-300 whitespace-nowrap">
                      {sale.receiptNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-400 font-mono text-xs whitespace-nowrap">
                      {formatDateTimeUz(sale.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-slate-200 whitespace-nowrap">
                      {sale.cashierName}
                    </td>
                    <td className="py-3 px-4 text-slate-300 text-xs whitespace-nowrap">
                      {PAYMENT_METHOD_LABELS[sale.paymentMethod]}
                    </td>
                    <td className="py-3 px-6 text-right font-mono font-semibold text-white whitespace-nowrap">
                      {formatUZS(sale.totalAmount)}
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
