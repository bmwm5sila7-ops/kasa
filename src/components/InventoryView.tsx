import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownUp, PackagePlus, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDateTimeUz, formatUZS } from '../lib/validation';
import type { Product, StockMovementType } from '../types/pos';

export function InventoryView() {
  const { session, products, stockMovements, adjustProductStock } = useStore();
  const canManage = session?.role === 'admin' || session?.role === 'warehouse';

  const [search, setSearch] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);

  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<Extract<StockMovementType, 'restock' | 'adjustment'>>('restock');
  const [addQty, setAddQty] = useState<number>(10);
  const [exactStock, setExactStock] = useState<number>(0);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const totalUnits = products.reduce((acc, p) => acc + p.stock, 0);
    const costValue = products.reduce((acc, p) => acc + p.costPrice * p.stock, 0);
    const retailValue = products.reduce((acc, p) => acc + p.salePrice * p.stock, 0);
    const lowCount = products.filter((p) => p.stock <= p.minStock).length;
    return { totalUnits, costValue, retailValue, lowCount };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (onlyLow && p.stock > p.minStock) return false;
        if (!q) return true;
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      })
      .sort((a, b) => a.stock - b.stock);
  }, [products, search, onlyLow]);

  const openAdjust = (p: Product) => {
    setAdjustTarget(p);
    setAdjustType('restock');
    setAddQty(10);
    setExactStock(p.stock);
    setReason('Yangi partiya kirimi');
    setError(null);
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const targetStock =
      adjustType === 'restock' ? adjustTarget.stock + Math.max(0, addQty) : Math.max(0, exactStock);

    setSaving(true);
    setError(null);
    try {
      await adjustProductStock({
        productId: adjustTarget.id,
        newStock: targetStock,
        type: adjustType,
        reason: reason || (adjustType === 'restock' ? 'Ombor kirimi' : 'Inventarizatsiya'),
      });
      setAdjustTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Qoldiqni yangilashda xatolik.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-white tracking-tight">
            Ombor va qoldiqlar
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Minimal qoldiq nazorati · Kirim qilish · Inventar harakati jurnali
          </p>
        </div>
      </div>

      {/* Valuation cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Umumiy tovar soni</div>
          <div className="text-2xl font-mono font-bold text-white tabular-nums">
            {stats.totalUnits} dona
          </div>
        </div>
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Ombor qiymati (xarid narxida)</div>
          <div className="text-2xl font-mono font-bold text-white tabular-nums">
            {formatUZS(stats.costValue)}
          </div>
        </div>
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Ombor qiymati (sotuv narxida)</div>
          <div className="text-2xl font-mono font-bold text-sky-400 tabular-nums">
            {formatUZS(stats.retailValue)}
          </div>
        </div>
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Kam qolgan / Tugagan</div>
          <div className="text-2xl font-mono font-bold text-amber-400 tabular-nums">
            {stats.lowCount} ta SKU
          </div>
        </div>
      </div>

      {stats.lowCount > 0 && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-200">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              {stats.lowCount} ta mahsulotning ombor qoldig‘i minimal me’yordan kam yoki tugagan.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyLow((prev) => !prev)}
            className="px-3.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-semibold whitespace-nowrap"
          >
            {onlyLow ? 'Barchasini ko‘rsatish' : 'Faqat kam qolganlarni ko‘rish'}
          </button>
        </div>
      )}

      {/* Stock table */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-sm w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Mahsulot yoki SKU qidirish..."
              className="w-full pl-10 pr-3 py-2 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyLow}
              onChange={(e) => setOnlyLow(e.target.checked)}
              className="w-4 h-4 rounded border-slate-600 bg-[#050A14] text-sky-500"
            />
            Faqat kam qolganlar
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="py-3 px-5 font-medium">Mahsulot</th>
                <th className="py-3 px-4 font-medium">SKU</th>
                <th className="py-3 px-4 font-medium text-right">Joriy qoldiq</th>
                <th className="py-3 px-4 font-medium text-right">Minimal</th>
                <th className="py-3 px-4 font-medium text-right">Qoldiq qiymati</th>
                <th className="py-3 px-4 font-medium">Holat</th>
                {canManage && <th className="py-3 px-5 font-medium text-right">Amal</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-sm">
              {filtered.map((p) => {
                const isOut = p.stock <= 0;
                const isLow = p.stock > 0 && p.stock <= p.minStock;
                return (
                  <tr key={p.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-medium text-slate-100">{p.name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-400">{p.sku}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-white">
                      {p.stock} dona
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-400">
                      {p.minStock}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-300">
                      {formatUZS(p.costPrice * p.stock)}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          isOut ? 'text-red-400' : isLow ? 'text-amber-400' : 'text-emerald-400'
                        }
                      >
                        {isOut ? 'Tugagan' : isLow ? 'Kam qolgan' : 'Yetarli'}
                      </span>
                    </td>
                    {canManage && (
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openAdjust(p)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-sky-300 text-xs font-semibold transition-colors"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          Kirim / Tuzatish
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Movement Log */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-2">
          <ArrowDownUp className="w-4 h-4 text-sky-400" />
          <h3 className="text-base font-display font-semibold text-white">
            Ombor harakati tarixi
          </h3>
        </div>
        {stockMovements.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Hali ombor harakati qayd etilmagan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-3 px-5 font-medium">Vaqt</th>
                  <th className="py-3 px-4 font-medium">Mahsulot</th>
                  <th className="py-3 px-4 font-medium">Turi</th>
                  <th className="py-3 px-4 font-medium text-right">O‘zgarish</th>
                  <th className="py-3 px-4 font-medium text-right">Yangi qoldiq</th>
                  <th className="py-3 px-4 font-medium">Sabab</th>
                  <th className="py-3 px-5 font-medium">Xodim</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {stockMovements.slice(0, 30).map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 px-5 font-mono text-slate-400 whitespace-nowrap">
                      {formatDateTimeUz(m.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-200 font-medium">{m.productName}</td>
                    <td className="py-2.5 px-4 text-slate-300">
                      {m.type === 'restock'
                        ? 'Kirim'
                        : m.type === 'sale'
                        ? 'Sotuv'
                        : m.type === 'return'
                        ? 'Qaytarish'
                        : 'Tuzatish'}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono font-semibold ${
                        m.quantityDelta >= 0 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-white">
                      {m.newStock}
                    </td>
                    <td className="py-2.5 px-4 text-slate-400">{m.reason || '—'}</td>
                    <td className="py-2.5 px-5 text-slate-300">{m.actorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#0B1221] border border-slate-700 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-display font-bold text-white">
                  Ombor qoldig‘ini yangilash
                </h3>
                <p className="text-xs text-slate-400">{adjustTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#050A14] border border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setAdjustType('restock')}
                  className={`py-2 rounded-md text-xs font-semibold ${
                    adjustType === 'restock'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Kirim qo‘shish (+)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustType('adjustment')}
                  className={`py-2 rounded-md text-xs font-semibold ${
                    adjustType === 'adjustment'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Aniq qoldiqni o‘rnatish
                </button>
              </div>

              <div className="text-xs text-slate-400 font-mono">
                Hozirgi qoldiq: <span className="text-white font-bold">{adjustTarget.stock} dona</span>
              </div>

              {adjustType === 'restock' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Qo‘shiladigan miqdor
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={addQty}
                    onChange={(e) => setAddQty(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-sky-400"
                  />
                  <div className="text-xs text-sky-400 font-mono mt-1.5">
                    Yangi qoldiq: {adjustTarget.stock + Math.max(0, addQty)} dona
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Yangi haqiqiy qoldiq
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={exactStock}
                    onChange={(e) =>
                      setExactStock(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Sabab / Izoh *
                </label>
                <input
                  type="text"
                  required
                  maxLength={240}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 text-sm"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
                >
                  {saving ? 'Saqlanmoqda...' : 'Tasdiqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
