import React, { useState } from 'react';
import { Activity, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDateTimeUz, ROLE_LABELS } from '../lib/validation';
import type { UserRole } from '../types/pos';

const PERMISSION_MATRIX: Array<{ module: string; admin: string; cashier: string; warehouse: string }> = [
  { module: 'Kassir oynasi (savdo va chek)', admin: 'To‘liq', cashier: 'To‘liq', warehouse: 'Yo‘q' },
  { module: 'Qaytarilgan mahsulotlar', admin: 'To‘liq', cashier: 'Rasmiylashtirish', warehouse: 'Ko‘rish' },
  { module: 'Mahsulotlar va kategoriyalar', admin: 'To‘liq', cashier: 'Faqat ko‘rish', warehouse: 'To‘liq' },
  { module: 'Ombor qoldiqlarini tuzatish', admin: 'To‘liq', cashier: 'Yo‘q', warehouse: 'To‘liq' },
  { module: 'Xarajatlar va moliyaviy hisobotlar', admin: 'To‘liq', cashier: 'Yo‘q', warehouse: 'Yo‘q' },
  { module: 'Xodimlar, rollar va zaxira nusxa', admin: 'To‘liq', cashier: 'Yo‘q', warehouse: 'Yo‘q' },
];

export function StaffAndAuditView() {
  const {
    session,
    staff,
    invites,
    auditLogs,
    inviteStaffByEmail,
    updateStaffRoleOrStatus,
    removeStaffInvite,
  } = useStore();

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('cashier');
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'staff' | 'audit'>('staff');

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInviting(true);
    try {
      await inviteStaffByEmail({
        email: inviteEmail,
        displayName: inviteName,
        role: inviteRole,
      });
      setInviteEmail('');
      setInviteName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Taklif yuborishda xatolik.');
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-white tracking-tight">
            Xodimlar, rollar va harakatlar jurnali
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Server tomondan tekshiriladigan RBAC ruxsatlari va xavfsizlik auditi
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B1221] border border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('staff')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              tab === 'staff'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Xodimlar va rollar
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              tab === 'audit'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Harakatlar jurnali ({auditLogs.length})
          </button>
        </div>
      </div>

      {tab === 'staff' ? (
        <div className="space-y-6">
          {/* Invite new staff form */}
          <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-sky-400" />
              <h3 className="text-base font-display font-semibold text-white">
                Yangi xodimni Google pochtasi orqali taklif qilish
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Xodim ko‘rsatilgan Gmail orqali tizimga kirganda Firestore xavfsizlik qoidalari unga faqat belgilangan rolni biriktiradi.
            </p>

            <form onSubmit={handleInvite} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className="block text-xs text-slate-400 mb-1">Google Email *</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="kassir@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs text-slate-400 mb-1">Ismi</label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Masalan: Dilnoza"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs text-slate-400 mb-1">Roli</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#050A14] border border-slate-700 text-sm text-white"
                >
                  <option value="cashier">Kassir</option>
                  <option value="warehouse">Omborchi</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={inviting}
                  className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm whitespace-nowrap"
                >
                  {inviting ? 'Saqlanmoqda...' : 'Taklif qilish'}
                </button>
              </div>
            </form>

            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {error}
              </div>
            )}

            {invites.length > 0 && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="text-xs font-medium text-slate-400">Kutilayotgan takliflar</div>
                <div className="divide-y divide-slate-800/60">
                  {invites.map((inv) => (
                    <div key={inv.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                      <div className="text-slate-200">
                        <span className="font-mono">{inv.email}</span>
                        {inv.displayName ? ` · ${inv.displayName}` : ''}
                        {' · '}
                        <span className="text-sky-400">{ROLE_LABELS[inv.role]}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeStaffInvite(inv.email)}
                        className="p-1.5 text-slate-400 hover:text-red-400"
                        title="Bekor qilish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Active Staff list */}
          <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800">
              <h3 className="text-base font-display font-semibold text-white">
                Faol xodimlar ({staff.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-3 px-6 font-medium">Xodim</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Roli</th>
                    <th className="py-3 px-6 font-medium">Holati</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {staff.map((member) => {
                    const isSelf = member.uid === session?.uid;
                    return (
                      <tr key={member.uid}>
                        <td className="py-3 px-6 font-medium text-slate-100">
                          {member.displayName} {isSelf ? '(Siz)' : ''}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-400">
                          {member.email}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            disabled={isSelf}
                            value={member.role}
                            onChange={(e) =>
                              void updateStaffRoleOrStatus({
                                uid: member.uid,
                                role: e.target.value as UserRole,
                                active: member.active,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#050A14] border border-slate-700 text-xs text-white disabled:opacity-60"
                          >
                            <option value="admin">Admin</option>
                            <option value="cashier">Kassir</option>
                            <option value="warehouse">Omborchi</option>
                          </select>
                        </td>
                        <td className="py-3 px-6">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              void updateStaffRoleOrStatus({
                                uid: member.uid,
                                role: member.role,
                                active: !member.active,
                              })
                            }
                            className={`text-xs font-semibold disabled:opacity-50 ${
                              member.active ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {member.active ? 'Faol' : 'Bloklangan'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Permissions Matrix */}
          <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              <h3 className="text-base font-display font-semibold text-white">
                Rollar bo‘yicha ruxsatlar matritsasi
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-3 px-6 font-medium">Bo‘lim / Amal</th>
                    <th className="py-3 px-4 font-medium">Admin</th>
                    <th className="py-3 px-4 font-medium">Kassir</th>
                    <th className="py-3 px-6 font-medium">Omborchi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {PERMISSION_MATRIX.map((row) => (
                    <tr key={row.module}>
                      <td className="py-3 px-6 text-slate-200 font-medium">{row.module}</td>
                      <td className="py-3 px-4 text-emerald-400 font-medium">{row.admin}</td>
                      <td className="py-3 px-4 text-sky-300">{row.cashier}</td>
                      <td className="py-3 px-6 text-slate-300">{row.warehouse}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#0B1221] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center gap-2">
            <Activity className="w-4 h-4 text-sky-400" />
            <h3 className="text-base font-display font-semibold text-white">
              Harakatlar jurnali (Audit Log)
            </h3>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Hali harakatlar qayd etilmagan.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-3 px-6 font-medium">Vaqt</th>
                    <th className="py-3 px-4 font-medium">Xodim</th>
                    <th className="py-3 px-4 font-medium">Roli</th>
                    <th className="py-3 px-4 font-medium">Amal</th>
                    <th className="py-3 px-6 font-medium">Tavsif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-800/30">
                      <td className="py-3 px-6 font-mono text-slate-400 whitespace-nowrap">
                        {formatDateTimeUz(log.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-slate-200 font-medium">{log.actorName}</td>
                      <td className="py-3 px-4 text-sky-400">{ROLE_LABELS[log.actorRole]}</td>
                      <td className="py-3 px-4 font-mono text-slate-300">{log.action}</td>
                      <td className="py-3 px-6 text-slate-300">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
