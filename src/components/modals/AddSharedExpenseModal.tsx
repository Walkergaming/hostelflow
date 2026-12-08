import { useState, type FormEvent } from 'react';
import { useApp } from '../../context/AppContext';
import { categoryLabel, convertCurrency, formatCurrency } from '../../utils/formatters';
import type { Currency, ExpenseCategory, PaymentSource } from '../../types';
import { X, ArrowRightLeft, Wallet, CreditCard } from 'lucide-react';

interface AddSharedExpenseModalProps {
  onClose: () => void;
}

const CATEGORIES: ExpenseCategory[] = [
  'food',
  'utilities',
  'internet',
  'cleaning',
  'transport',
  'health',
  'entertainment',
  'other',
];

export default function AddSharedExpenseModal({ onClose }: AddSharedExpenseModalProps) {
  const { activeGroup, currentUser, activeGroupMembers, addTransaction, isTreasurer, globalExchangeRate } = useApp();

  const groupCurrency: Currency = activeGroup?.currency ?? 'IDR';
  const rate = globalExchangeRate.rate;
  const canPickOtherPayer = !!(currentUser && (currentUser.role === 'admin' || isTreasurer));

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [inputCurrency, setInputCurrency] = useState<Currency>(groupCurrency);
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [paymentSource, setPaymentSource] = useState<PaymentSource>('kas_bersama');
  const [paidBy, setPaidBy] = useState(currentUser?.id ?? '');

  if (!activeGroup || !currentUser) return null;

  const effectivePaidBy = canPickOtherPayer ? (paidBy || currentUser.id) : currentUser.id;
  const numericAmount = parseFloat(amount.replace(',', '.')) || 0;
  const convertedAmount =
    inputCurrency === groupCurrency
      ? numericAmount
      : Math.round(convertCurrency(numericAmount, inputCurrency, groupCurrency, rate) * 100) / 100;
  const otherCurrency: Currency = inputCurrency === 'IDR' ? 'MYR' : 'IDR';
  const otherPreview = convertCurrency(numericAmount, inputCurrency, otherCurrency, rate);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!description.trim() || numericAmount <= 0) return;

    await addTransaction({
      groupId: activeGroup.id,
      date: new Date().toISOString().slice(0, 10),
      description: description.trim(),
      amount: groupCurrency === 'IDR' ? Math.round(convertedAmount) : convertedAmount,
      currency: groupCurrency,
      category,
      type: 'expense',
      paidBy: effectivePaidBy,
      paymentSource,
      isReimbursed: paymentSource === 'kas_bersama',
      splitBetween: activeGroup.memberIds,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#1E1D30] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-white/10">
          <div>
            <h3 className="font-bold text-gray-800 dark:text-white">Tambah Pengeluaran Bersama</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {activeGroup.name} · Input fleksibel IDR / MYR
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Deskripsi
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Belanja Dapur / Tagihan Listrik"
              required
              className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3 py-2.5 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Dibayar Oleh
              </label>
              {canPickOtherPayer ? (
                <select
                  value={paidBy}
                  onChange={(e) => setPaidBy(e.target.value)}
                  className="w-full border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3 py-2.5 text-sm"
                >
                  {activeGroupMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.roomNumber})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="w-full border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 text-gray-700 dark:text-gray-200 rounded-xl px-3 py-2.5 text-sm">
                  {currentUser.name} ({currentUser.roomNumber})
                </div>
              )}
            </div>
          </div>

          {/* Sumber Dana: Kas Bersama vs Talangan Pribadi */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Sumber Dana Pembelian
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentSource('kas_bersama')}
                className={`p-3 rounded-xl border text-left transition ${
                  paymentSource === 'kas_bersama'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200'
                    : 'border-gray-200 dark:border-white/15 text-gray-600 dark:text-gray-300'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Wallet size={14} />
                  Uang Kas Bersama
                </div>
                <p className="text-[11px] opacity-75 mt-0.5">Langsung potong kas</p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentSource('talangan_pribadi')}
                className={`p-3 rounded-xl border text-left transition ${
                  paymentSource === 'talangan_pribadi'
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    : 'border-gray-200 dark:border-white/15 text-gray-600 dark:text-gray-300'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <CreditCard size={14} />
                  Talangan Pribadi
                </div>
                <p className="text-[11px] opacity-75 mt-0.5">Diganti kas nanti</p>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Nominal
              </label>
              <div className="flex bg-gray-100 dark:bg-white/10 rounded-lg p-0.5 text-xs font-semibold">
                {(['IDR', 'MYR'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setInputCurrency(c)}
                    className={`px-2.5 py-0.5 rounded-md transition ${
                      inputCurrency === c
                        ? 'bg-indigo-500 text-white'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              min="0"
              step={inputCurrency === 'MYR' ? '0.01' : '1'}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={inputCurrency === 'MYR' ? '50.00' : '150000'}
              required
              className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-4 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-indigo-400"
            />
            {numericAmount > 0 && (
              <p className="mt-1.5 text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                <ArrowRightLeft size={12} />
                Setara {formatCurrency(otherPreview, otherCurrency)} (Kurs Global: 1 MYR = {Math.round(rate).toLocaleString('id-ID')} IDR)
              </p>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-white/20 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold"
            >
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
