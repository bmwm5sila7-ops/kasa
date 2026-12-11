import React, { useState } from 'react';
import { Edit2, FolderTree, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Category } from '../types/pos';

const COLOR_PRESETS = ['#0EA5E9', '#10B981', '#6366F1', '#F59E0B', '#EC4899', '#38BDF8'];

export function CategoriesView() {
  const { session, categories, products, saveCategory, deleteCategory } = useStore();
  const canManage = session?.role === 'admin' || session?.role === 'warehouse';

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState('#0EA5E9');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setAccentColor('#0EA5E9');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description);
    setAccentColor(cat.accentColor || '#0EA5E9');
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Kategoriya nomini kiriting.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveCategory({ id: editing?.id, name, description, accentColor });
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    setError(null);
    try {
      await deleteCategory(cat.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kategoriyani o‘chirib bo‘lmadi.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-white tracking-tight">
            Kategoriyalar
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Mahsulot guruhlari va katalog tuzilmasi ({categories.length} ta)
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Kategoriya qo‘shish
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      )}

      {categories.length === 0 ? (
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-12 text-center space-y-2">
          <FolderTree className="w-8 h-8 text-sky-400/60 mx-auto" />
          <p className="text-base font-medium text-slate-200">Kategoriyalar hali yaratilmagan</p>
          <p className="text-sm text-slate-400">
            Mahsulotlarni tartiblash uchun birinchi kategoriyani qo‘shing.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id).length;
            return (
              <div
                key={cat.id}
                className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: cat.accentColor || '#0EA5E9' }}
                      />
                      <h3 className="text-base font-display font-semibold text-white">
                        {cat.name}
                      </h3>
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-slate-800"
                          aria-label="Tahrirlash"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(cat)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800"
                          aria-label="O‘chirish"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {cat.description || 'Tavsif kiritilmagan'}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-800/80 text-xs font-mono text-slate-300">
                  {count} ta mahsulot
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#0B1221] border border-slate-700 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-display font-bold text-white">
                {editing ? 'Kategoriyani tahrirlash' : 'Yangi kategoriya'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Kategoriya nomi *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Tavsif</label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">Rang belgisi</label>
                <div className="flex items-center gap-2">
                  {COLOR_PRESETS.map((clr) => (
                    <button
                      key={clr}
                      type="button"
                      onClick={() => setAccentColor(clr)}
                      className={`w-7 h-7 rounded-lg transition-transform ${
                        accentColor === clr ? 'ring-2 ring-white scale-110' : ''
                      }`}
                      style={{ backgroundColor: clr }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 text-sm"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
                >
                  {saving ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
