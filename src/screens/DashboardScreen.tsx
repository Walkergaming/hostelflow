import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { formatCurrency, categoryLabel, categoryColor, formatDate, convertCurrency } from '../utils/formatters';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, AreaChart, Area, XAxis, YAxis } from 'recharts';
import { TrendingUp, TrendingDown, Wallet, PieChart as PieIcon, ArrowUpRight } from 'lucide-react';

export default function DashboardScreen() {
  const { activeGroup, transactions, contributions, displayCurrency, globalExchangeRate } = useApp();
  const rate = globalExchangeRate.rate;
  const cur = displayCurrency;

  const groupTx = useMemo(() =>
    transactions.filter(t => t.groupId === activeGroup?.id),
    [transactions, activeGroup]
  );

  const totalExpenses = useMemo(() =>
    groupTx.filter(t => t.type === 'expense')
      .reduce((s, t) => s + convertCurrency(t.amount, t.currency, cur, rate), 0),
    [groupTx, cur, rate]
  );
  const totalIncome = useMemo(() =>
    contributions.filter(c => c.groupId === activeGroup?.id && c.status === 'paid')
      .reduce((s, c) => s + convertCurrency(c.amount, c.currency, cur, rate), 0),
    [contributions, activeGroup, cur, rate]
  );

  const catData = useMemo(() => {
    const map: Record<string, number> = {};
    groupTx.filter(t => t.type === 'expense').forEach(t => {
      map[t.category] = (map[t.category] ?? 0) + convertCurrency(t.amount, t.currency, cur, rate);
    });
    return Object.entries(map).map(([cat, val]) => ({
      name: categoryLabel[cat as keyof typeof categoryLabel] ?? cat,
      value: val,
      color: categoryColor[cat as keyof typeof categoryColor] ?? '#ccc',
    }));
  }, [groupTx, cur, rate]);

  const trendData = useMemo(() => {
    const days: Record<string, number> = {};
    groupTx.forEach(t => {
      const d = t.date.slice(5);
      days[d] = (days[d] ?? 0) + (t.type === 'expense' ? convertCurrency(t.amount, t.currency, cur, rate) : 0);
    });
    return Object.entries(days).sort().map(([d, v]) => ({ day: d, pengeluaran: v }));
  }, [groupTx, cur, rate]);

  const net = totalIncome - totalExpenses;

  const kpiCards = [
    { label: 'Total Pengeluaran', value: formatCurrency(totalExpenses, cur), icon: TrendingDown, color: '#FF6B6B', bg: '#FF6B6B15' },
    { label: 'Total Pemasukan',   value: formatCurrency(totalIncome,   cur), icon: TrendingUp,   color: '#4ECDC4', bg: '#4ECDC415' },
    { label: 'Saldo Bersih',      value: formatCurrency(Math.abs(net), cur), icon: Wallet,        color: net >= 0 ? '#6C63FF' : '#FF6B6B', bg: net >= 0 ? '#6C63FF15' : '#FF6B6B15' },
    { label: 'Transaksi',         value: `${groupTx.length}`,                icon: PieIcon,       color: '#FFE66D', bg: '#FFE66D15' },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* KPI */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map(c => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="card flex items-start gap-4">
              <div className="rounded-xl p-3 flex-shrink-0" style={{ background: c.bg }}>
                <Icon size={22} style={{ color: c.color }} />
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{c.label}</p>
                <p className="text-lg font-bold text-gray-800 dark:text-white mt-0.5">{c.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Donut */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800 dark:text-white">Pengeluaran per Kategori</h3>
          </div>
          {catData.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">Belum ada data.</p>
          ) : (
            <div className="flex items-center gap-4">
              <ResponsiveContainer width={180} height={180}>
                <PieChart>
                  <Pie data={catData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value">
                    {catData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0), cur)} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2">
                {catData.map(d => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-sm" style={{ background: d.color }} />
                      <span className="text-gray-600 dark:text-gray-300">{d.name}</span>
                    </div>
                    <span className="font-medium text-gray-800 dark:text-white">{formatCurrency(d.value, cur)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Area trend */}
        <div className="card">
          <h3 className="font-semibold text-gray-800 dark:text-white mb-4">Tren Pengeluaran</h3>
          {trendData.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">Belum ada data.</p>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6C63FF" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6C63FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${(v/1000).toFixed(0)}K`} />
                <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0), cur)} />
                <Area type="monotone" dataKey="pengeluaran" stroke="#6C63FF" fill="url(#grad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Recent transactions */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-800 dark:text-white">Transaksi Terbaru</h3>
          <ArrowUpRight size={16} className="text-gray-400" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-white/10">
                <th className="text-left pb-2 text-gray-400 font-medium">Tanggal</th>
                <th className="text-left pb-2 text-gray-400 font-medium">Deskripsi</th>
                <th className="text-left pb-2 text-gray-400 font-medium">Kategori</th>
                <th className="text-right pb-2 text-gray-400 font-medium">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {groupTx.slice(-6).reverse().map(tx => (
                <tr key={tx.id} className="border-b border-gray-50 dark:border-white/5 last:border-0">
                  <td className="py-3 text-gray-500 dark:text-gray-400 text-xs">{formatDate(tx.date)}</td>
                  <td className="py-3 text-gray-800 dark:text-white font-medium">{tx.description}</td>
                  <td className="py-3">
                    <span className="badge text-white text-xs" style={{ background: categoryColor[tx.category] + 'CC' }}>
                      {categoryLabel[tx.category]}
                    </span>
                  </td>
                  <td className={`py-3 text-right font-semibold ${tx.type === 'expense' ? 'text-red-500' : 'text-green-500'}`}>
                    {tx.type === 'expense' ? '-' : '+'}{formatCurrency(tx.amount, tx.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
