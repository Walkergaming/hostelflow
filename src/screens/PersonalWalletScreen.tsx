import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatDate, categoryLabel, categoryColor, convertCurrency } from '../utils/formatters';
import { Plus, Wallet, TrendingDown, TrendingUp, Lock } from 'lucide-react';
import AddPersonalModal from '../components/modals/AddPersonalModal';

export default function PersonalWalletScreen() {
  const { personalTransactions, currentUser, displayCurrency, globalExchangeRate } = useApp();
  const [showAdd, setShowAdd] = useState(false);
  const rate = globalExchangeRate.rate;

  const myTx = useMemo(() =>
    personalTransactions.filter(t => t.userId === currentUser?.id),
    [personalTransactions, currentUser]
  );

  const expenses = myTx
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + convertCurrency(t.amount, t.currency, displayCurrency, rate), 0);
  const income = myTx
    .filter(t => t.type === 'income')
    .reduce((s, t) => s + convertCurrency(t.amount, t.currency, displayCurrency, rate), 0);
  const net = income - expenses;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
            Dompet Pribadi
            <span className="badge bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
              <Lock size={11} /> Privat
            </span>
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Transaksi pribadi {currentUser?.name}</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition shadow"
        >
          <Plus size={16} />
          Tambah
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center">
            <Wallet size={22} className="text-indigo-500" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Saldo Bersih</p>
            <p className={`text-xl font-bold ${net >= 0 ? 'text-indigo-600' : 'text-red-500'}`}>{formatCurrency(Math.abs(net), displayCurrency)}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-green-100 dark:bg-green-500/20 flex items-center justify-center">
            <TrendingUp size={22} className="text-green-500" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Pemasukan</p>
            <p className="text-xl font-bold text-green-500">{formatCurrency(income, displayCurrency)}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-red-100 dark:bg-red-500/20 flex items-center justify-center">
            <TrendingDown size={22} className="text-red-400" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Pengeluaran</p>
            <p className="text-xl font-bold text-red-500">{formatCurrency(expenses, displayCurrency)}</p>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="font-semibold text-gray-800 dark:text-white mb-4">Riwayat Transaksi</h3>
        {myTx.length === 0 ? (
          <p className="text-gray-400 text-sm py-4 text-center">Belum ada transaksi pribadi.</p>
        ) : (
          <div className="space-y-2">
            {myTx.slice().reverse().map(tx => (
              <div key={tx.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: categoryColor[tx.category] + '25' }}>
                  <span className="text-sm">{tx.type === 'income' ? '💰' : '💸'}</span>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800 dark:text-white">{tx.description}</p>
                  <p className="text-xs text-gray-400">{formatDate(tx.date)} · {categoryLabel[tx.category]}</p>
                </div>
                <span className={`text-sm font-bold ${tx.type === 'income' ? 'text-green-500' : 'text-red-500'}`}>
                  {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount, tx.currency)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {showAdd && <AddPersonalModal onClose={() => setShowAdd(false)} />}
    </div>
  );
}
