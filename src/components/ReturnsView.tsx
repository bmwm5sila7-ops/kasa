import React from 'react';
import { RotateCcw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDateTimeUz, formatUZS, PAYMENT_METHOD_LABELS } from '../lib/validation';
import type { NavSection } from '../types/pos';

export function ReturnsView({ onNavigate }: { onNavigate: (section: NavSection) => void }) {
  const { returns } = useStore();

  const totalRefunded = returns.reduce((acc, r) => acc + r.refundAmount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-white tracking-tight">
            Qaytarilgan mahsulotlar
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Jami {returns.length} ta qaytarish · Umumiy summa:{' '}
            <span className="font-mono text-amber-400">{formatUZS(totalRefunded)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('sales')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-100 text-sm font-medium whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          Savdo tarixidan qaytarish
        </button>
      </div>

      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
        {returns.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-base font-medium text-slate-200">Qaytarilgan mahsulotlar yo‘q</p>
            <p className="text-sm text-slate-400">
              Mahsulotni qaytarish uchun “Savdo tarixi” bo‘limidan tegishli chekni tanlang.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Asl chek</th>
                  <th className="py-3.5 px-4 font-medium">Sana</th>
                  <th className="py-3.5 px-4 font-medium">Qaytarilgan mahsulotlar</th>
                  <th className="py-3.5 px-4 font-medium">Sabab</th>
                  <th className="py-3.5 px-4 font-medium">Usul</th>
                  <th className="py-3.5 px-4 font-medium">Xodim</th>
                  <th className="py-3.5 px-5 font-medium text-right">Qaytarilgan summa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {returns.map((ret) => (
                  <tr key={ret.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-mono font-semibold text-sky-300 whitespace-nowrap">
                      {ret.receiptNumber}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTimeUz(ret.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-200">
                      {ret.items.map((i) => `${i.name} (${i.quantity} dona)`).join(', ')}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300">{ret.reason}</td>
                    <td className="py-3 px-4 text-xs text-slate-400">
                      {PAYMENT_METHOD_LABELS[ret.refundMethod]}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300">{ret.processedByName}</td>
                    <td className="py-3 px-5 text-right font-mono font-bold text-amber-400 whitespace-nowrap">
                      -{formatUZS(ret.refundAmount)}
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
