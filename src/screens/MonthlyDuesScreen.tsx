import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatCurrency, getInitials, monthLabel, convertCurrency } from '../utils/formatters';
import { getCurrentMonthKey } from '../utils/dates';
import { CheckCircle2, Clock, AlertTriangle, CreditCard } from 'lucide-react';
import PayDueModal from '../components/modals/PayDueModal';

export default function MonthlyDuesScreen() {
  const { activeGroup, contributions, users, currentUser, isTreasurer, displayCurrency, globalExchangeRate } = useApp();
  const [payTarget, setPayTarget] = useState<{ userId: string; month: string } | null>(null);

  const currentMonth = getCurrentMonthKey();
  const groupContribs = useMemo(() =>
    contributions.filter(c => c.groupId === activeGroup?.id && c.month === currentMonth),
    [contributions, activeGroup, currentMonth]
  );

  const paid   = groupContribs.filter(c => c.status === 'paid').length;
  const total  = groupContribs.length;
  const cur    = displayCurrency;
  const amount = activeGroup
    ? convertCurrency(activeGroup.monthlyDue, activeGroup.currency, cur, globalExchangeRate.rate)
    : 0;

  const myContrib = groupContribs.find(c => c.userId === currentUser?.id);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-800 dark:text-white">Iuran Bulanan</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">{monthLabel(currentMonth)} · {activeGroup?.name}</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-500/20 flex items-center justify-center">
            <CheckCircle2 size={24} className="text-green-500" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Sudah Bayar</p>
            <p className="text-2xl font-bold text-gray-800 dark:text-white">{paid}/{total}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center">
            <CreditCard size={24} className="text-indigo-500" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Iuran per Orang</p>
            <p className="text-2xl font-bold text-gray-800 dark:text-white">{formatCurrency(amount, cur)}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-orange-100 dark:bg-orange-500/20 flex items-center justify-center">
            <Clock size={24} className="text-orange-500" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Belum Bayar</p>
            <p className="text-2xl font-bold text-gray-800 dark:text-white">{total - paid}</p>
          </div>
        </div>
      </div>

      {/* My due status */}
      {myContrib && (
        <div className={`card border-2 ${myContrib.status === 'paid' ? 'border-green-200 dark:border-green-500/30' : 'border-orange-200 dark:border-orange-500/30'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Status Iuran Saya</p>
              <p className={`text-lg font-bold mt-1 ${myContrib.status === 'paid' ? 'text-green-500' : 'text-orange-500'}`}>
                {myContrib.status === 'paid' ? '✅ Lunas' : '⏳ Belum Lunas'}
              </p>
            </div>
            {myContrib.status !== 'paid' && (
              <button
                onClick={() => setPayTarget({ userId: currentUser!.id, month: currentMonth })}
                className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-semibold transition"
              >
                Bayar Sekarang
              </button>
            )}
          </div>
        </div>
      )}

      {/* Member list */}
      <div className="card">
        <h3 className="font-semibold text-gray-800 dark:text-white mb-4">Status per Penghuni</h3>
        <div className="space-y-3">
          {groupContribs.map(c => {
            const u = users.find(x => x.id === c.userId);
            if (!u) return null;
            const StatusIcon = c.status === 'paid' ? CheckCircle2 : c.status === 'overdue' ? AlertTriangle : Clock;
            const statusColor = c.status === 'paid' ? 'text-green-500' : c.status === 'overdue' ? 'text-red-500' : 'text-orange-500';
            return (
              <div key={c.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0" style={{ background: u.avatarColor }}>
                  {getInitials(u.name)}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800 dark:text-white">{u.name}</p>
                  <p className="text-xs text-gray-400">{u.roomNumber}</p>
                </div>
                <StatusIcon size={18} className={statusColor} />
                <span className={`text-xs font-semibold capitalize ${statusColor}`}>
                  {c.status === 'paid' ? 'Lunas' : c.status === 'overdue' ? 'Terlambat' : 'Pending'}
                </span>
                {/* Treasurer/Admin can mark payment for others; members can only pay themselves */}
                {c.status !== 'paid' && (isTreasurer || currentUser?.role === 'admin' || c.userId === currentUser?.id) && (
                  <button
                    onClick={() => setPayTarget({ userId: c.userId, month: currentMonth })}
                    className="text-xs bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 px-3 py-1 rounded-lg hover:bg-indigo-200 transition"
                  >
                    Bayar
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {payTarget && (
        <PayDueModal
          userId={payTarget.userId}
          month={payTarget.month}
          onClose={() => setPayTarget(null)}
        />
      )}
    </div>
  );
}
