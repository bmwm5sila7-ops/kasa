import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EXPENSE_CATEGORY_LABELS, formatDateUz, formatUZS } from '../lib/validation';
import type { Expense, ExpenseCategory } from '../types/pos';

export function ExpensesView() {
  const { expenses, saveExpense, deleteExpense } = useStore();

  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('rent');
  const [amount, setAmount] = useState<number>(0);
  const [expenseDate, setExpenseDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    if (catFilter === 'all') return expenses;
    return expenses.filter((e) => e.category === catFilter);
  }, [expenses, catFilter]);

  const totalAmount = filtered.reduce((acc, e) => acc + e.amount, 0);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setCategory('rent');
    setAmount(0);
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setTitle(exp.title);
    setCategory(exp.category);
    setAmount(exp.amount);
    setExpenseDate(exp.expenseDate);
    setNote(exp.note || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || amount <= 0) return;
    setSaving(true);
    try {
      await saveExpense({
        id: editing?.id,
        title,
        category,
        amount,
        expenseDate,
        note,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-white tracking-tight">Xarajatlar</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Ijara, kommunal, ish haqi va boshqa operatsion xarajatlar · Jami:{' '}
            <span className="font-mono text-white font-semibold">{formatUZS(totalAmount)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Xarajat qo‘shish
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
            catFilter === 'all'
              ? 'bg-sky-500 text-slate-950 font-semibold'
              : 'bg-[#0B1221] border border-slate-800 text-slate-300'
          }`}
        >
          Barchasi
        </button>
        {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              catFilter === cat
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'bg-[#0B1221] border border-slate-800 text-slate-300'
            }`}
          >
            {EXPENSE_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            Xarajatlar kiritilmagan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Xarajat nomi</th>
                  <th className="py-3.5 px-4 font-medium">Turi</th>
                  <th className="py-3.5 px-4 font-medium">Sana</th>
                  <th className="py-3.5 px-4 font-medium">Izoh</th>
                  <th className="py-3.5 px-4 font-medium text-right">Summa</th>
                  <th className="py-3.5 px-5 font-medium text-right">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-medium text-slate-100">{exp.title}</td>
                    <td className="py-3 px-4 text-xs text-slate-300">
                      {EXPENSE_CATEGORY_LABELS[exp.category]}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-400">
                      {formatDateUz(exp.expenseDate)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-400">{exp.note || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-red-400 whitespace-nowrap">
                      -{formatUZS(exp.amount)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(exp)}
                          className="p-2 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-slate-800"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteExpense(exp.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#0B1221] border border-slate-700 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-display font-bold text-white">
                {editing ? 'Xarajatni tahrirlash' : 'Yangi xarajat'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Xarajat nomi *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Kategoriya
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
                  >
                    {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {EXPENSE_CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Sana</label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Summa (UZS) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={amount || ''}
                  onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Izoh</label>
                <input
                  type="text"
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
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
