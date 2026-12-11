import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Boxes,
  FolderTree,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CategoriesView } from './components/CategoriesView';
import { CustomersView } from './components/CustomersView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpensesView } from './components/ExpensesView';
import { InventoryView } from './components/InventoryView';
import { PosView } from './components/PosView';
import { ProductsView } from './components/ProductsView';
import { ReportsView } from './components/ReportsView';
import { ReturnsView } from './components/ReturnsView';
import { SalesHistoryView } from './components/SalesHistoryView';
import { SettingsView } from './components/SettingsView';
import { StaffAndAuditView } from './components/StaffAndAuditView';
import { StoreProvider, useStore } from './context/StoreContext';
import { canAccessSection, ROLE_LABELS } from './lib/validation';
import type { NavSection, UserRole } from './types/pos';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos', label: 'Kassir oynasi', icon: ShoppingCart },
  { id: 'products', label: 'Mahsulotlar', icon: Package },
  { id: 'categories', label: 'Kategoriyalar', icon: FolderTree },
  { id: 'inventory', label: 'Ombor va qoldiqlar', icon: Boxes },
  { id: 'sales', label: 'Savdo tarixi', icon: History },
  { id: 'returns', label: 'Qaytarilganlar', icon: RotateCcw },
  { id: 'expenses', label: 'Xarajatlar', icon: Receipt },
  { id: 'customers', label: 'Mijozlar', icon: Users },
  { id: 'reports', label: 'Hisobotlar', icon: BarChart3 },
  { id: 'staff', label: 'Xodimlar va rollar', icon: ShieldCheck },
  { id: 'settings', label: 'Sozlamalar', icon: Settings },
];

function SmartKassirShell() {
  const { session, store, switchDemoRole, logout } = useStore();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = useMemo(() => {
    if (!session) return [];
    return NAV_ITEMS.filter((item) => canAccessSection(session.role, item.id));
  }, [session]);

  useEffect(() => {
    if (!session) return;
    if (!canAccessSection(session.role, activeSection)) {
      const fallback = session.role === 'cashier' ? 'pos' : 'dashboard';
      setActiveSection(fallback);
    }
  }, [session, activeSection]);

  if (!session) {
    return <AuthGate />;
  }

  const activeNavLabel =
    NAV_ITEMS.find((n) => n.id === activeSection)?.label || 'Smart Kassir';

  const handleNavigate = (section: NavSection) => {
    if (canAccessSection(session.role, section)) {
      setActiveSection(section);
      setMobileMenuOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050A14] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#080F1E] border-r border-slate-800/80 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800/80">
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400 shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-white truncate">
            Smart Kassir
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          {session.mode === 'demo' && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-amber-300 font-medium">
                Demo rolini sinash:
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#050A14] border border-slate-800 rounded-lg">
                {(['admin', 'cashier', 'warehouse'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => switchDemoRole(r)}
                    className={`py-1 px-1 rounded text-[11px] font-medium transition-colors ${
                      session.role === r
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{session.displayName}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {ROLE_LABELS[session.role]} · {session.mode === 'firebase' ? 'Bulut' : 'Demo'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors shrink-0"
              title="Chiqish"
              aria-label="Chiqish"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-sm flex">
          <div className="w-72 max-w-[85vw] bg-[#080F1E] border-r border-slate-800 h-full flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
              <span className="font-display font-bold text-white">Smart Kassir</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
                        : 'text-slate-300 hover:bg-slate-800/50 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800 flex items-center justify-between">
              <div className="text-xs">
                <div className="text-white font-semibold">{session.displayName}</div>
                <div className="text-slate-400">{ROLE_LABELS[session.role]}</div>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-medium"
              >
                Chiqish
              </button>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (3 zones: Context / Store info / Primary action) */}
        <header className="h-16 sticky top-0 z-20 bg-[#050A14]/90 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-10 h-10 rounded-lg border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white shrink-0"
              aria-label="Menyu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-400 truncate">
              <span className="text-slate-200 font-medium">{store.name}</span>
              <span className="mx-2 text-slate-600">/</span>
              <span className="text-sky-400 font-medium">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canAccessSection(session.role, 'pos') && activeSection !== 'pos' && (
              <button
                type="button"
                onClick={() => handleNavigate('pos')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                Kassir oynasi
              </button>
            )}
          </div>
        </header>

        {/* Local Demo Warning Banner */}
        {session.mode === 'demo' && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 sm:px-6 py-2 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              Demo rejimi faol: ma’lumotlar faqat shu brauzerning <span className="font-mono">localStorage</span> xotirasida saqlanadi (boshqa qurilmalarga sinxronlanmaydi).
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="font-semibold text-sky-300 hover:text-sky-200 whitespace-nowrap"
            >
              Bulutli Google kirishga o‘tish
            </button>
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeSection === 'dashboard' && <DashboardView onNavigate={handleNavigate} />}
          {activeSection === 'pos' && <PosView />}
          {activeSection === 'products' && <ProductsView />}
          {activeSection === 'categories' && <CategoriesView />}
          {activeSection === 'inventory' && <InventoryView />}
          {activeSection === 'sales' && <SalesHistoryView />}
          {activeSection === 'returns' && <ReturnsView onNavigate={handleNavigate} />}
          {activeSection === 'expenses' && <ExpensesView />}
          {activeSection === 'customers' && <CustomersView />}
          {activeSection === 'reports' && <ReportsView />}
          {activeSection === 'staff' && <StaffAndAuditView />}
          {activeSection === 'settings' && <SettingsView />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <SmartKassirShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
