import { useState, type FormEvent } from 'react';
import { useApp } from '../../context/AppContext';
import { categoryLabel, convertCurrency, formatCurrency } from '../../utils/formatters';
import type { Currency, ExpenseCategory } from '../../types';
import { X, ArrowRightLeft } from 'lucide-react';

interface AddPersonalModalProps {
  onClose: () => void;
}

const CATEGORIES: ExpenseCategory[] = [
  'food',
  'transport',
  'utilities',
  'internet',
  'cleaning',
  'entertainment',
  'health',
  'other',
];

export default function AddPersonalModal({ onClose }: AddPersonalModalProps) {
  const { currentUser, displayCurrency, addPersonalTransaction, globalExchangeRate } = useApp();

  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [inputCurrency, setInputCurrency] = useState<Currency>(displayCurrency);
  const [category, setCategory] = useState<ExpenseCategory>('food');

  if (!currentUser) return null;

  const rate = globalExchangeRate.rate;
  const numericAmount = parseFloat(amount.replace(',', '.')) || 0;
  const otherCurrency: Currency = inputCurrency === 'IDR' ? 'MYR' : 'IDR';
  const otherPreview = convertCurrency(numericAmount, inputCurrency, otherCurrency, rate);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!description.trim() || numericAmount <= 0) return;

    addPersonalTransaction({
      userId: currentUser.id,
      date: new Date().toISOString().slice(0, 10),
      description: description.trim(),
      amount: inputCurrency === 'IDR' ? Math.round(numericAmount) : numericAmount,
      currency: inputCurrency,
      category,
      type,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#1E1D30] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-white/10">
          <div>
            <h3 className="font-bold text-gray-800 dark:text-white">Catat Transaksi Pribadi</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Privat hanya untuk akun {currentUser.name}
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
          <div className="grid grid-cols-2 gap-2 bg-gray-100 dark:bg-white/10 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                type === 'expense'
                  ? 'bg-red-500 text-white shadow'
                  : 'text-gray-600 dark:text-gray-300'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                type === 'income'
                  ? 'bg-green-500 text-white shadow'
                  : 'text-gray-600 dark:text-gray-300'
              }`}
            >
              Pemasukan
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Deskripsi
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={type === 'expense' ? 'Contoh: Makan Siang' : 'Contoh: Gaji / Kiriman'}
              required
              className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-400"
            />
          </div>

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
              placeholder={inputCurrency === 'MYR' ? '25.00' : '50000'}
              required
              className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-4 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-indigo-400"
            />
            {numericAmount > 0 && (
              <p className="mt-1.5 text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                <ArrowRightLeft size={12} />
                Setara {formatCurrency(otherPreview, otherCurrency)}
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
