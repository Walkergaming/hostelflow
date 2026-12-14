import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatDate, categoryLabel, categoryColor, getInitials, convertCurrency } from '../utils/formatters';
import { Plus, Users, AlertCircle, CheckCircle2, Image as ImageIcon, X } from 'lucide-react';
import AddSharedExpenseModal from '../components/modals/AddSharedExpenseModal';

export default function SharedPoolScreen() {
  const {
    activeGroup,
    transactions,
    users,
    displayCurrency,
    globalExchangeRate,
    currentUser,
    isTreasurer,
    isGroupAdmin,
    reimburseTransaction,
  } = useApp();
  const [showAdd, setShowAdd] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<string | null>(null);
  const [reimburseMsg, setReimburseMsg] = useState('');

  const rate = globalExchangeRate.rate;
  const cur = displayCurrency;
  const canReimburse = !!(currentUser && (isGroupAdmin || isTreasurer));

  const groupTx = useMemo(
    () => transactions.filter(t => t.groupId === activeGroup?.id),
    [transactions, activeGroup]
  );

  const pendingTalangan = useMemo(
    () => groupTx.filter(t => t.type === 'expense' && t.paymentSource === 'talangan_pribadi' && !t.isReimbursed),
    [groupTx]
  );

  const totalPendingTalangan = pendingTalangan.reduce(
    (s, t) => s + convertCurrency(t.amount, t.currency, cur, rate),
    0
  );

  const totalExpenses = groupTx
    .filter(t => t.type === 'expense' && (t.paymentSource !== 'talangan_pribadi' || t.isReimbursed))
    .reduce((s, t) => s + convertCurrency(t.amount, t.currency, cur, rate), 0);
  const perPerson =
    activeGroup && activeGroup.memberIds.length > 0 ? totalExpenses / activeGroup.memberIds.length : 0;

  const userSpent = useMemo(() => {
    const map: Record<string, number> = {};
    groupTx
      .filter(t => t.type === 'expense')
      .forEach(t => {
        map[t.paidBy] = (map[t.paidBy] ?? 0) + convertCurrency(t.amount, t.currency, cur, rate);
      });
    return map;
  }, [groupTx, cur, rate]);

  const handleReimburse = async (txId: string) => {
    const res = await reimburseTransaction(txId);
    if (res.message) {
      setReimburseMsg(res.message);
      setTimeout(() => setReimburseMsg(''), 3000);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-white">Kas Bersama</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">{activeGroup?.name}</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition shadow"
        >
          <Plus size={16} />
          Tambah Pengeluaran
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">Pengeluaran Kas Bersama</p>
          <p className="text-2xl font-bold text-gray-800 dark:text-white mt-1">{formatCurrency(totalExpenses, cur)}</p>
        </div>
        <div className="card text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">Rata-rata / Orang</p>
          <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">{formatCurrency(perPerson, cur)}</p>
        </div>
        <div className="card text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">Talangan Menunggu Ganti</p>
          <p className="text-2xl font-bold text-amber-500 mt-1">{formatCurrency(totalPendingTalangan, cur)}</p>
        </div>
      </div>

      {/* Pending Talangan Queue */}
      {pendingTalangan.length > 0 && (
        <div className="card border border-amber-200 dark:border-amber-500/30 bg-amber-50/50 dark:bg-amber-500/10 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-amber-800 dark:text-amber-300 text-sm flex items-center gap-2">
              <AlertCircle size={17} />
              Daftar Talangan Pribadi Menunggu Diganti ({pendingTalangan.length})
            </h3>
            {reimburseMsg && (
              <span className="text-xs font-semibold text-green-600 dark:text-green-400">{reimburseMsg}</span>
            )}
          </div>
          <div className="space-y-2">
            {pendingTalangan.map(tx => {
              const payer = users.find(u => u.id === tx.paidBy);
              const val = convertCurrency(tx.amount, tx.currency, cur, rate);
              return (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#1E1D30] border border-amber-100 dark:border-white/10"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-800 dark:text-white">{tx.description}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Ditalangi oleh <strong>{payer?.name ?? 'Anggota'}</strong> · {formatDate(tx.date)} ·{' '}
                      <strong className="text-amber-600 dark:text-amber-400">{formatCurrency(val, cur)}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {tx.invoiceImageUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewInvoice(tx.invoiceImageUrl!)}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/15 text-xs font-medium text-gray-600 dark:text-gray-300 flex items-center gap-1"
                      >
                        <ImageIcon size={13} /> Invoice
                      </button>
                    )}
                    {canReimburse ? (
                      <button
                        type="button"
                        onClick={() => handleReimburse(tx.id)}
                        className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <CheckCircle2 size={13} /> Ganti dari Kas
                      </button>
                    ) : (
                      <span className="badge bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        Menunggu Bendahara
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Members who paid */}
      <div className="card">
        <h3 className="font-semibold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
          <Users size={18} /> Kontribusi Pengeluaran (Kas &amp; Talangan)
        </h3>
        <div className="space-y-3">
          {activeGroup?.memberIds.map(uid => {
            const u = users.find(x => x.id === uid);
            if (!u) return null;
            const paid = userSpent[uid] ?? 0;
            const totalAll = Object.values(userSpent).reduce((a, b) => a + b, 0);
            const pct = totalAll > 0 ? (paid / totalAll) * 100 : 0;
            return (
              <div key={uid} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0" style={{ background: u.avatarColor }}>
                  {getInitials(u.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-gray-800 dark:text-white">{u.name}</span>
                    <span className="text-gray-500 dark:text-gray-400">{formatCurrency(paid, cur)}</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: u.avatarColor }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transaction list */}
      <div className="card">
        <h3 className="font-semibold text-gray-800 dark:text-white mb-4">Semua Transaksi</h3>
        <div className="space-y-2">
          {groupTx.length === 0 && <p className="text-gray-400 text-sm">Belum ada transaksi.</p>}
          {groupTx.slice().reverse().map(tx => {
            const paidByUser = users.find(u => u.id === tx.paidBy);
            const isTalangan = tx.paymentSource === 'talangan_pribadi';
            const displayAmt = convertCurrency(tx.amount, tx.currency, cur, rate);
            return (
              <div key={tx.id} className="flex flex-wrap items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 transition">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: categoryColor[tx.category] + '25' }}>
                  <span className="text-sm">💸</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-gray-800 dark:text-white">{tx.description}</p>
                    {isTalangan && (
                      <span
                        className={`badge ${
                          tx.isReimbursed
                            ? 'bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-300'
                            : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {tx.isReimbursed ? 'Talangan Lunas' : 'Talangan'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400">
                    {formatDate(tx.date)} · oleh {paidByUser?.name ?? '—'} ·{' '}
                    {isTalangan ? 'Dana Pribadi' : 'Kas Bersama'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {tx.invoiceImageUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewInvoice(tx.invoiceImageUrl!)}
                      className="p-1.5 rounded-lg text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
                      title="Lihat foto invoice"
                    >
                      <ImageIcon size={15} />
                    </button>
                  )}
                  <span className="badge text-white text-xs" style={{ background: categoryColor[tx.category] + 'CC' }}>
                    {categoryLabel[tx.category]}
                  </span>
                  <span className={`text-sm font-semibold ${tx.type === 'expense' ? 'text-red-500' : 'text-green-500'}`}>
                    {tx.type === 'expense' ? '-' : '+'}{formatCurrency(displayAmt, cur)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showAdd && <AddSharedExpenseModal onClose={() => setShowAdd(false)} />}

      {previewInvoice && (
        <div
          className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewInvoice(null)}
        >
          <div className="relative max-w-lg w-full bg-white dark:bg-[#1E1D30] rounded-2xl p-3" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewInvoice(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
            >
              <X size={16} />
            </button>
            <img src={previewInvoice} alt="Invoice" className="w-full max-h-[75vh] object-contain rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
}
