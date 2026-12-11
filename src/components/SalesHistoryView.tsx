import React, { useMemo, useState } from 'react';
import { FileText, RotateCcw, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  formatDateTimeUz,
  formatUZS,
  PAYMENT_METHOD_LABELS,
} from '../lib/validation';
import type { PaymentMethod, RefundMethod, Sale } from '../types/pos';
import { ReceiptModal } from './ReceiptModal';

export function SalesHistoryView() {
  const { session, store, sales, returns, processSaleReturn } = useStore();
  const canReturn = session?.role === 'admin' || session?.role === 'cashier';

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [selectedReceipt, setSelectedReceipt] = useState<Sale | null>(null);

  const [returnTarget, setReturnTarget] = useState<Sale | null>(null);
  const [returnQtys, setReturnQtys] = useState<Record<string, number>>({});
  const [refundMethod, setRefundMethod] = useState<RefundMethod>('cash');
  const [returnReason, setReturnReason] = useState('');
  const [returnError, setReturnError] = useState<string | null>(null);
  const [processingReturn, setProcessingReturn] = useState(false);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (methodFilter !== 'all' && s.paymentMethod !== methodFilter) return false;
      if (!q) return true;
      return (
        s.receiptNumber.toLowerCase().includes(q) ||
        s.cashierName.toLowerCase().includes(q) ||
        (s.customerName && s.customerName.toLowerCase().includes(q))
      );
    });
  }, [sales, search, methodFilter]);

  const getPreviouslyReturned = (saleId: string, productId: string) => {
    return returns
      .filter((r) => r.saleId === saleId)
      .reduce((sum, r) => {
        const hit = r.items.find((i) => i.productId === productId);
        return sum + (hit ? hit.quantity : 0);
      }, 0);
  };

  const openReturnModal = (sale: Sale) => {
    setReturnTarget(sale);
    const initial: Record<string, number> = {};
    for (const item of sale.items) {
      initial[item.productId] = 0;
    }
    setReturnQtys(initial);
    setRefundMethod('cash');
    setReturnReason('');
    setReturnError(null);
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    const items = Object.entries(returnQtys)
      .filter(([, qty]) => qty > 0)
      .map(([productId, quantity]) => ({ productId, quantity }));

    if (items.length === 0) {
      setReturnError('Kamida bitta mahsulot uchun qaytarish miqdorini kiriting.');
      return;
    }

    setProcessingReturn(true);
    setReturnError(null);
    try {
      await processSaleReturn({
        saleId: returnTarget.id,
        items,
        refundMethod,
        reason: returnReason,
      });
      setReturnTarget(null);
    } catch (err) {
      setReturnError(err instanceof Error ? err.message : 'Qaytarishda xatolik yuz berdi.');
    } finally {
      setProcessingReturn(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-display font-bold text-white tracking-tight">Savdo tarixi</h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Barcha yakunlangan cheklar, chop etish va mahsulot qaytarish amallari
        </p>
      </div>

      {/* Filters */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Chek raqami, kassir yoki mijoz..."
            className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
          className="w-full sm:w-auto px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-sky-400"
        >
          <option value="all">Barcha to‘lov usullari</option>
          <option value="cash">Naqd pul</option>
          <option value="card_recorded">Karta (terminal)</option>
          <option value="transfer_recorded">Bank o‘tkazmasi</option>
          <option value="mixed">Aralash</option>
        </select>
      </div>

      {/* Sales Table */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
        {filteredSales.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            Tanlangan mezonlar bo‘yicha savdolar topilmadi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Chek №</th>
                  <th className="py-3.5 px-4 font-medium">Sana</th>
                  <th className="py-3.5 px-4 font-medium">Kassir / Mijoz</th>
                  <th className="py-3.5 px-4 font-medium">Pozitsiyalar</th>
                  <th className="py-3.5 px-4 font-medium">To‘lov usuli</th>
                  <th className="py-3.5 px-4 font-medium text-right">Summa</th>
                  <th className="py-3.5 px-4 font-medium">Holat</th>
                  <th className="py-3.5 px-5 font-medium text-right">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-mono font-semibold text-sky-300 whitespace-nowrap">
                      {sale.receiptNumber}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTimeUz(sale.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="text-slate-100 font-medium">{sale.cashierName}</div>
                      <div className="text-slate-400">{sale.customerName || 'Oddiy xaridor'}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-300">
                      {sale.items.reduce((a, b) => a + b.quantity, 0)} dona
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300">
                      {PAYMENT_METHOD_LABELS[sale.paymentMethod]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-white whitespace-nowrap">
                      {formatUZS(sale.totalAmount)}
                      {sale.returnedAmount > 0 && (
                        <div className="text-[11px] font-normal text-amber-400">
                          Qaytarildi: -{formatUZS(sale.returnedAmount)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          sale.status === 'completed'
                            ? 'text-emerald-400'
                            : sale.status === 'partially_returned'
                            ? 'text-amber-400'
                            : 'text-red-400'
                        }
                      >
                        {sale.status === 'completed'
                          ? 'Yakunlangan'
                          : sale.status === 'partially_returned'
                          ? 'Qisman qaytarilgan'
                          : sale.status === 'returned'
                          ? 'To‘liq qaytarilgan'
                          : 'Bekor qilingan'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(sale)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Chek
                        </button>
                        {canReturn &&
                          sale.status !== 'returned' &&
                          sale.status !== 'voided' && (
                            <button
                              type="button"
                              onClick={() => openReturnModal(sale)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-medium"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Qaytarish
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedReceipt && (
        <ReceiptModal
          sale={selectedReceipt}
          store={store}
          onClose={() => setSelectedReceipt(null)}
        />
      )}

      {/* Return Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#0B1221] border border-slate-700 rounded-2xl p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-display font-bold text-white">
                  Mahsulotni qaytarish
                </h3>
                <p className="text-xs text-slate-400">Chek: {returnTarget.receiptNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReturnSubmit} className="space-y-4">
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
                {returnTarget.items.map((item) => {
                  const prevRet = getPreviouslyReturned(returnTarget.id, item.productId);
                  const maxRet = Math.max(0, item.quantity - prevRet);
                  return (
                    <div
                      key={item.productId}
                      className="p-3.5 bg-[#070D1A] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-100 truncate">
                          {item.name}
                        </div>
                        <div className="text-xs font-mono text-slate-400">
                          Sotilgan: {item.quantity} · Qaytarilgan: {prevRet} · Qolgan: {maxRet}
                        </div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={maxRet}
                        disabled={maxRet === 0}
                        value={returnQtys[item.productId] || 0}
                        onChange={(e) =>
                          setReturnQtys((prev) => ({
                            ...prev,
                            [item.productId]: Math.min(
                              maxRet,
                              Math.max(0, Math.floor(Number(e.target.value) || 0))
                            ),
                          }))
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-center text-white"
                      />
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Qaytarish usuli
                </label>
                <select
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value as RefundMethod)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
                >
                  <option value="cash">Naqd pul qaytarildi</option>
                  <option value="card_recorded">Karta orqali qaytarish qayd etildi</option>
                  <option value="transfer_recorded">Bank o‘tkazmasi orqali qayd etildi</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Qaytarish sababi *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={240}
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Masalan: O‘lchami to‘g‘ri kelmadi..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
                />
              </div>

              {returnError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {returnError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 text-sm"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={processingReturn}
                  className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-sm"
                >
                  {processingReturn ? 'Saqlanmoqda...' : 'Qaytarishni tasdiqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
