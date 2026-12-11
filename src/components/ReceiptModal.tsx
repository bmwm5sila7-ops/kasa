import React from 'react';
import { Download, Printer, X } from 'lucide-react';
import { downloadReceiptPDF } from '../lib/exports';
import { formatDateTimeUz, formatUZS, PAYMENT_METHOD_LABELS } from '../lib/validation';
import type { Sale, StoreSettings } from '../types/pos';

interface ReceiptModalProps {
  sale: Sale;
  store: StoreSettings;
  onClose: () => void;
}

export function ReceiptModal({ sale, store, onClose }: ReceiptModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0B1221] border border-slate-700 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div>
            <h3 className="text-base font-display font-semibold text-white">
              Savdo cheki · {sale.receiptNumber}
            </h3>
            <p className="text-xs text-slate-400">Chop etish va PDF saqlashga tayyor</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Yopish"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 flex justify-center bg-[#060B15]">
          <div
            id="printable-receipt"
            className="w-full max-w-[330px] bg-white text-slate-950 rounded-lg p-5 font-mono text-xs space-y-3 shadow-lg"
          >
            <div className="text-center space-y-1 border-b border-dashed border-slate-300 pb-3">
              <div className="text-sm font-bold tracking-tight uppercase">{store.name}</div>
              {store.address && <div className="text-[11px] text-slate-600">{store.address}</div>}
              {store.phone && <div className="text-[11px] text-slate-600">Tel: {store.phone}</div>}
            </div>

            <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-2.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Chek №:</span>
                <span className="font-semibold">{sale.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sana:</span>
                <span>{formatDateTimeUz(sale.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kassir:</span>
                <span>{sale.cashierName}</span>
              </div>
              {sale.customerName && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Mijoz:</span>
                  <span>{sale.customerName}</span>
                </div>
              )}
            </div>

            <div className="space-y-2 border-b border-dashed border-slate-300 pb-3">
              {sale.items.map((item) => (
                <div key={item.productId} className="space-y-0.5">
                  <div className="font-semibold text-slate-900">{item.name}</div>
                  <div className="flex justify-between text-[11px] text-slate-700">
                    <span>
                      {item.quantity} x {formatUZS(item.unitPrice)}
                      {item.discountPercent > 0 ? ` (-${item.discountPercent}%)` : ''}
                    </span>
                    <span className="font-semibold">{formatUZS(item.lineTotal)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-300 pb-3">
              <div className="flex justify-between text-slate-600">
                <span>Oraliq summa:</span>
                <span>{formatUZS(sale.subtotal)}</span>
              </div>
              {sale.discountAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Chegirma:</span>
                  <span>-{formatUZS(sale.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold pt-1 text-slate-950">
                <span>JAMI TO‘LOV:</span>
                <span>{formatUZS(sale.totalAmount)}</span>
              </div>
            </div>

            <div className="space-y-1 text-[11px] text-slate-700">
              <div className="flex justify-between gap-2">
                <span>To‘lov usuli:</span>
                <span className="text-right font-medium">
                  {PAYMENT_METHOD_LABELS[sale.paymentMethod]}
                </span>
              </div>
              {sale.cashPaid > 0 && (
                <div className="flex justify-between">
                  <span>Naqd qabul:</span>
                  <span>{formatUZS(sale.cashPaid)}</span>
                </div>
              )}
              {sale.cardPaid > 0 && (
                <div className="flex justify-between">
                  <span>Karta (qayd etilgan):</span>
                  <span>{formatUZS(sale.cardPaid)}</span>
                </div>
              )}
              {sale.changeAmount > 0 && (
                <div className="flex justify-between font-semibold">
                  <span>Qaytim:</span>
                  <span>{formatUZS(sale.changeAmount)}</span>
                </div>
              )}
            </div>

            {store.receiptFooter && (
              <div className="pt-2 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-600 leading-relaxed">
                {store.receiptFooter}
              </div>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 flex items-center justify-end gap-2.5 bg-[#0B1221]">
          <button
            type="button"
            onClick={() => downloadReceiptPDF(sale, store)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            PDF saqlash
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Chop etish
          </button>
        </div>
      </div>
    </div>
  );
}
