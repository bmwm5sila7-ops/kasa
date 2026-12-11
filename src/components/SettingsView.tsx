import React, { useRef, useState } from 'react';
import { CheckCircle2, Database, Download, RotateCcw, Upload } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function SettingsView() {
  const {
    session,
    store,
    updateStoreSettings,
    exportBackupJson,
    restoreBackupJson,
    resetDemoData,
  } = useStore();

  const [name, setName] = useState(store.name);
  const [address, setAddress] = useState(store.address);
  const [phone, setPhone] = useState(store.phone);
  const [receiptFooter, setReceiptFooter] = useState(store.receiptFooter);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await updateStoreSettings({ name, address, phone, receiptFooter });
      setStatusMsg('Do‘kon sozlamalari saqlandi.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = () => {
    const payload = exportBackupJson();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SmartKassir_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Zaxira nusxa (JSON) yuklab olindi.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await restoreBackupJson(parsed);
      setStatusMsg('Zaxira nusxa muvaffaqiyatli tiklandi.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Zaxira faylini o‘qishda xatolik.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-display font-bold text-white tracking-tight">Sozlamalar</h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Do‘kon rekvizitlari, zaxira nusxa (Backup/Restore) va ma’lumotlar bazasi arxitekturasi
        </p>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Store profile form */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-6 space-y-4"
      >
        <h3 className="text-base font-display font-semibold text-white">Do‘kon ma’lumotlari</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Do‘kon nomi *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Telefon raqami
            </label>
            <input
              type="text"
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 font-mono text-sm text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Manzil</label>
            <input
              type="text"
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Chek tagidagi xabar
            </label>
            <input
              type="text"
              maxLength={300}
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm"
          >
            {saving ? 'Saqlanmoqda...' : 'Sozlamalarni saqlash'}
          </button>
        </div>
      </form>

      {/* Backup & Restore */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-sky-400" />
          <h3 className="text-base font-display font-semibold text-white">
            Zaxira nusxa yaratish va tiklash
          </h3>
        </div>
        <p className="text-sm text-slate-400 leading-relaxed">
          Barcha kategoriyalar, mahsulotlar, savdolar, qaytarishlar, xarajatlar va mijozlarni JSON formatida yuklab oling yoki avvalgi nusxadan tiklang.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
          >
            <Download className="w-4 h-4" />
            Zaxira nusxani yuklab olish (JSON)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-100 text-sm font-medium"
          >
            <Upload className="w-4 h-4" />
            Zaxira nusxadan tiklash
          </button>

          {session?.mode === 'demo' && (
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setStatusMsg('Demo ma’lumotlar boshlang‘ich holatga qaytarildi.');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-500/40 hover:bg-red-500/10 text-red-300 text-sm font-medium"
            >
              <RotateCcw className="w-4 h-4" />
              Demo bazani tiklash
            </button>
          )}
        </div>
      </div>

      {/* Persistence & Security Architecture Info */}
      <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-6 space-y-3">
        <h3 className="text-base font-display font-semibold text-white">
          Saqlash rejimi va xavfsizlik holati
        </h3>
        <div className="text-xs text-slate-300 space-y-2 leading-relaxed">
          <div>
            Joriy rejim:{' '}
            <span className="font-semibold text-sky-400">
              {session?.mode === 'firebase'
                ? `Cloud Firestore (${session.storeId}) — ko‘p qurilmali real vaqt sinxronizatsiyasi`
                : 'Lokal Demo rejimi (localStorage) — faqat shu brauzerda saqlanadi'}
            </span>
          </div>
          <p className="text-slate-400">
            Bulutli rejimda barcha yozish va o‘qish amallari server tomondagi <span className="font-mono text-slate-300">firestore.rules</span> orqali rol va sxema validatsiyasidan o‘tkaziladi. Savdo yakunlanganda ombor qoldig‘i atomar tranzaksiya orqali yangilanadi.
          </p>
        </div>
      </div>
    </div>
  );
}
