import React, { useState } from 'react';
import { ArrowRight, Database, Lock, MonitorSmartphone, ShieldCheck, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ROLE_LABELS } from '../lib/validation';
import type { UserRole } from '../types/pos';

export function AuthGate() {
  const {
    authReady,
    signInWithGoogle,
    enterDemoMode,
    pendingApproval,
    createPersonalCloudStore,
    logout,
    authError,
    loadingData,
  } = useStore();

  const [demoRole, setDemoRole] = useState<UserRole>('admin');
  const [storeName, setStoreName] = useState('Mening Do‘konim');
  const [seedSample, setSeedSample] = useState(true);
  const [creatingStore, setCreatingStore] = useState(false);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingStore(true);
    try {
      await createPersonalCloudStore(storeName, seedSample);
    } finally {
      setCreatingStore(false);
    }
  };

  if (!authReady || loadingData) {
    return (
      <div className="min-h-screen bg-[#050A14] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#0B1221] border border-slate-800 rounded-xl p-8 space-y-4">
          <div className="h-6 w-40 bg-slate-800 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-800/70 rounded animate-pulse" />
          <div className="h-11 w-full bg-slate-800 rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (pendingApproval) {
    return (
      <div className="min-h-screen bg-[#050A14] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-xl w-full bg-[#0B1221] border border-slate-800 rounded-xl p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-sky-400">Google hisobi tasdiqlandi</p>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Do‘kon ishchi maydonini tanlang
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Siz <span className="text-slate-200 font-medium">{pendingApproval.email}</span> orqali kirdingiz.
              Asosiy do‘konga qo‘shilish uchun administrator sizni xodim sifatida taklif qilishi kerak yoki hoziroq o‘zingizning bulutli do‘koningizni ochishingiz mumkin.
            </p>
          </div>

          <form onSubmit={handleCreateStore} className="space-y-4 pt-2 border-t border-slate-800/80">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Yangi do‘kon nomi
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                placeholder="Masalan: Baraka Savdo Markazi"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={seedSample}
                onChange={(e) => setSeedSample(e.target.checked)}
                className="w-4 h-4 rounded border-slate-600 bg-[#050A14] text-sky-500 focus:ring-sky-500"
              />
              Boshlang‘ich namuna mahsulotlar va kategoriyalarni yuklash
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={creatingStore}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <Store className="w-4 h-4" />
                {creatingStore ? 'Yaratilmoqda...' : 'Shaxsiy bulutli do‘kon ochish'}
              </button>

              <button
                type="button"
                onClick={() => enterDemoMode('admin')}
                className="px-4 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Lokal Demo rejimiga o‘tish
              </button>

              <button
                type="button"
                onClick={() => void logout()}
                className="px-3 py-2.5 text-sm text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Chiqish
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050A14] text-slate-100 flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left brand & system overview */}
        <div className="lg:col-span-7 bg-[#0B1221] border border-slate-800/90 rounded-2xl p-8 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400">
                <Store className="w-5 h-5" />
              </div>
              <span className="text-lg font-display font-bold tracking-tight text-white">
                Smart Kassir
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white leading-tight">
                Savdo nuqtasi, ombor va moliya nazorati yagona tizimda
              </h1>
              <p className="text-base text-slate-400 leading-relaxed max-w-xl">
                Kichik do‘konlar va savdo shoxobchalari uchun tezkor kassir oynasi, real vaqtdagi ombor qoldig‘i, qaytarishlar, xarajatlar va foyda hisobotlari.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-slate-800/80">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sky-400 text-sm font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Server himoyasi
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Admin, Kassir va Omborchi rollari Firestore Security Rules orqali tekshiriladi.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sky-400 text-sm font-semibold">
                <Database className="w-4 h-4 shrink-0" />
                Atomar ombor
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Har bir chek yakunlanganda ombor qoldig‘i tranzaksiya ichida yangilanadi.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sky-400 text-sm font-semibold">
                <MonitorSmartphone className="w-4 h-4 shrink-0" />
                Har xil qurilma
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Kompyuterda to‘liq POS, planshet va telefonda sensorli boshqaruv.
              </p>
            </div>
          </div>
        </div>

        {/* Right authentication & demo mode */}
        <div className="lg:col-span-5 bg-[#0B1221] border border-slate-800/90 rounded-2xl p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-display font-bold text-white">Tizimga kirish</h2>
              <p className="text-sm text-slate-400 mt-1">
                Bir nechta qurilmada sinxron ishlash uchun Google hisobingiz bilan kiring.
              </p>
            </div>

            {authError && (
              <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 leading-relaxed">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full min-h-[46px] px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors shadow-[0_0_24px_rgba(14,165,233,0.25)] whitespace-nowrap"
            >
              <Lock className="w-4 h-4 shrink-0" />
              Google orqali bulutli tizimga kirish
            </button>
          </div>

          <div className="pt-6 border-t border-slate-800/80 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-200">
                Lokal Demo rejimi (sinov uchun)
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Diqqat: Demo rejimida barcha o‘zgarishlar faqat shu brauzer xotirasida (<span className="font-mono text-slate-300">localStorage</span>) saqlanadi va boshqa qurilmalarga uzatilmaydi.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#050A14] border border-slate-800 rounded-lg">
              {(['admin', 'cashier', 'warehouse'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDemoRole(r)}
                  className={`py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    demoRole === r
                      ? 'bg-slate-800 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {ROLE_LABELS[r]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => enterDemoMode(demoRole)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-700 hover:border-sky-400/60 bg-[#070E1C] text-slate-100 hover:text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              Demo rejimida ochish ({ROLE_LABELS[demoRole]})
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
