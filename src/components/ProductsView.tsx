import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDateUz, formatUZS, validateProductInput } from '../lib/validation';
import type { Product } from '../types/pos';
import { ProductVisual } from './ProductVisual';

type StockFilter = 'all' | 'ok' | 'low' | 'out';

export function ProductsView() {
  const { session, categories, products, saveProduct, deleteProduct, seedCloudSampleCatalog } =
    useStore();

  const canManage = session?.role === 'admin' || session?.role === 'warehouse';

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [costPrice, setCostPrice] = useState<number>(0);
  const [salePrice, setSalePrice] = useState<number>(0);
  const [stock, setStock] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(5);
  const [supplier, setSupplier] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (stockFilter === 'low' && (p.stock <= 0 || p.stock > p.minStock)) return false;
      if (stockFilter === 'ok' && p.stock <= p.minStock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.supplier && p.supplier.toLowerCase().includes(q))
      );
    });
  }, [products, search, categoryFilter, stockFilter]);

  const openAdd = () => {
    setEditing(null);
    setFormError(null);
    setName('');
    setSku(`SKU-${Math.floor(1000 + Math.random() * 9000)}`);
    setBarcode('');
    setCategoryId(categories[0]?.id || '');
    setCostPrice(0);
    setSalePrice(0);
    setStock(0);
    setMinStock(5);
    setSupplier('');
    setImageUrl('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setFormError(null);
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode || '');
    setCategoryId(p.categoryId);
    setCostPrice(p.costPrice);
    setSalePrice(p.salePrice);
    setStock(p.stock);
    setMinStock(p.minStock);
    setSupplier(p.supplier || '');
    setImageUrl(p.imageUrl || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const err = validateProductInput(
      { name, sku, categoryId, costPrice, salePrice, stock, minStock },
      products,
      editing?.id
    );
    if (err) {
      setFormError(err);
      return;
    }
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) {
      setFormError('Tanlangan kategoriya topilmadi.');
      return;
    }

    setSaving(true);
    try {
      await saveProduct({
        id: editing?.id,
        name,
        sku,
        barcode,
        categoryId: cat.id,
        categoryName: cat.name,
        costPrice,
        salePrice,
        stock,
        minStock,
        imageUrl,
        supplier,
      });
      setModalOpen(false);
    } catch (e2) {
      setFormError(e2 instanceof Error ? e2.message : 'Saqlashda xatolik yuz berdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteProduct(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-white tracking-tight">
            Mahsulotlar katalogi
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Jami {products.length} ta pozitsiya · Narxlar, shtrix-kod va yetkazib beruvchilar
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-2.5">
            {products.length === 0 && session?.mode === 'firebase' && (
              <button
                type="button"
                onClick={() => void seedCloudSampleCatalog()}
                className="px-4 py-2.5 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-200 text-sm font-medium whitespace-nowrap"
              >
                Namuna mahsulotlar
              </button>
            )}
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Mahsulot qo‘shish
            </button>
          </div>
        )}
      </div>

      {/* Filters bar */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nomi, SKU, shtrix-kod yoki yetkazib beruvchi..."
            className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-sky-400"
          >
            <option value="all">Barcha kategoriyalar</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4 flex items-center gap-1 p-1 bg-[#050A14] border border-slate-800 rounded-lg overflow-x-auto">
          {(
            [
              ['all', 'Barchasi'],
              ['ok', 'Yetarli'],
              ['low', 'Kam'],
              ['out', 'Tugagan'],
            ] as Array<[StockFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStockFilter(key)}
              className={`flex-1 px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                stockFilter === key
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-base font-medium text-slate-200">Mahsulotlar topilmadi</p>
            <p className="text-sm text-slate-400">
              Filtrlarni tozalang yoki yangi mahsulot qo‘shing.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Mahsulot</th>
                  <th className="py-3.5 px-4 font-medium">SKU / Shtrix-kod</th>
                  <th className="py-3.5 px-4 font-medium">Kategoriya</th>
                  <th className="py-3.5 px-4 font-medium text-right">Xarid narxi</th>
                  <th className="py-3.5 px-4 font-medium text-right">Sotuv narxi</th>
                  <th className="py-3.5 px-4 font-medium text-right">Qoldiq</th>
                  <th className="py-3.5 px-4 font-medium">Sana</th>
                  {canManage && <th className="py-3.5 px-5 font-medium text-right">Amal</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {filtered.map((p) => {
                  const isOut = p.stock <= 0;
                  const isLow = p.stock > 0 && p.stock <= p.minStock;
                  return (
                    <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <ProductVisual
                            src={p.imageUrl}
                            alt={p.name}
                            className="w-11 h-11 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-slate-100 truncate max-w-[230px]">
                              {p.name}
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              {p.supplier || 'Yetkazib beruvchi ko‘rsatilmagan'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                        <div>{p.sku}</div>
                        {p.barcode && <div className="text-slate-500">{p.barcode}</div>}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                        {p.categoryName}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-300 whitespace-nowrap">
                        {formatUZS(p.costPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-white whitespace-nowrap">
                        {formatUZS(p.salePrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs whitespace-nowrap">
                        <span
                          className={
                            isOut
                              ? 'text-red-400 font-semibold'
                              : isLow
                              ? 'text-amber-400 font-semibold'
                              : 'text-emerald-400'
                          }
                        >
                          {p.stock} dona
                        </span>
                        <div className="text-[11px] text-slate-500">Min: {p.minStock}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                        {formatDateUz(p.createdAt)}
                      </td>
                      {canManage && (
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="p-2 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-slate-800 transition-colors"
                              aria-label="Tahrirlash"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
                              aria-label="O‘chirish"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-xl w-full bg-[#0B1221] border border-slate-700 rounded-2xl p-6 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-display font-bold text-white">
                {editing ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot qo‘shish'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {categories.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-sm text-amber-200">
                Mahsulot qo‘shishdan oldin Kategoriyalar bo‘limida kamida bitta kategoriya yarating.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Mahsulot nomi *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      SKU kodi *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={64}
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Shtrix-kod
                    </label>
                    <input
                      type="text"
                      maxLength={64}
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Kategoriya *
                    </label>
                    <select
                      required
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Yetkazib beruvchi
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={supplier}
                      onChange={(e) => setSupplier(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Xarid narxi (UZS) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={costPrice}
                      onChange={(e) => setCostPrice(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Sotuv narxi (UZS) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={salePrice}
                      onChange={(e) => setSalePrice(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Ombordagi miqdor *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={stock}
                      onChange={(e) => setStock(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Minimal qoldiq *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={minStock}
                      onChange={(e) =>
                        setMinStock(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Rasm manzili (ixtiyoriy URL)
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="/src/assets/images/... yoki https://..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>
                </div>

                {formError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                    {formError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2.5 rounded-lg border border-slate-700 text-slate-300 text-sm font-medium"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm"
                  >
                    {saving ? 'Saqlanmoqda...' : 'Saqlash'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-[#0B1221] border border-slate-700 rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-display font-bold text-white">
              Mahsulotni o‘chirasizmi?
            </h3>
            <p className="text-sm text-slate-300">
              “{deleteTarget.name}” katalogdan o‘chiriladi.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 text-sm"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-400 text-white text-sm font-semibold"
              >
                O‘chirish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
