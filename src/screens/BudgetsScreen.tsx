import { useMemo, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  categoryLabel,
  categoryColor,
  convertCurrency,
} from '../utils/formatters';
import type { Currency, ExpenseCategory } from '../types';
import { Plus, X, Edit3, Trash2, Check, ArrowRightLeft } from 'lucide-react';

const ALL_CATEGORIES: ExpenseCategory[] = [
  'food',
  'utilities',
  'internet',
  'cleaning',
  'transport',
  'entertainment',
  'health',
  'other',
];

export default function BudgetsScreen() {
  const {
    budgets,
    activeGroup,
    displayCurrency,
    globalExchangeRate,
    addBudget,
    updateBudget,
    deleteBudget,
  } = useApp();

  const [showAdd, setShowAdd] = useState(false);
  const [newCategory, setNewCategory] = useState<ExpenseCategory>('transport');
  const [newLimit, setNewLimit] = useState('');
  const [inputCurrency, setInputCurrency] = useState<Currency>(displayCurrency);
  const [formMsg, setFormMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const groupCurrency: Currency = activeGroup?.currency ?? 'IDR';
  const rate = globalExchangeRate.rate;
  const otherCurrency: Currency = displayCurrency === 'IDR' ? 'MYR' : 'IDR';

  const groupBudgets = useMemo(
    () => budgets.filter(b => b.groupId === activeGroup?.id),
    [budgets, activeGroup]
  );

  const totalLimitInDisplay = useMemo(
    () => groupBudgets.reduce((s, b) => s + convertCurrency(b.limit, b.currency, displayCurrency, rate), 0),
    [groupBudgets, displayCurrency, rate]
  );
  const totalSpentInDisplay = useMemo(
    () => groupBudgets.reduce((s, b) => s + convertCurrency(b.spent, b.currency, displayCurrency, rate), 0),
    [groupBudgets, displayCurrency, rate]
  );

  const numericNewLimit = parseFloat(newLimit.replace(',', '.')) || 0;
  const previewOtherCur: Currency = inputCurrency === 'IDR' ? 'MYR' : 'IDR';
  const previewOtherVal = convertCurrency(numericNewLimit, inputCurrency, previewOtherCur, rate);

  const handleAddBudget = async (e: FormEvent) => {
    e.preventDefault();
    const res = await addBudget({
      category: newCategory,
      limit: numericNewLimit,
      currency: inputCurrency,
    });
    if (res.success) {
      setNewLimit('');
      setShowAdd(false);
      setFormMsg({ ok: true, text: res.message ?? 'Anggaran ditambahkan.' });
      setTimeout(() => setFormMsg(null), 3000);
    } else {
      setFormMsg({ ok: false, text: res.message ?? 'Gagal menambah anggaran.' });
    }
  };

  const handleSaveEdit = async (b: { id: string; currency: Currency }) => {
    const val = parseFloat(editValue.replace(',', '.')) || 0;
    if (val > 0) {
      const normalized =
        displayCurrency === b.currency
          ? val
          : b.currency === 'IDR'
          ? Math.round(convertCurrency(val, displayCurrency, 'IDR', rate))
          : Math.round(convertCurrency(val, displayCurrency, 'MYR', rate) * 100) / 100;
      await updateBudget(b.id, normalized);
    }
    setEditingId(null);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-white">Anggaran</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {activeGroup?.name} · Mei 2025 · Kurs Global: 1 MYR = {rate.toLocaleString('id-ID')} IDR
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setInputCurrency(displayCurrency);
            setShowAdd(true);
          }}
          className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition shadow"
        >
          <Plus size={16} />
          Tambah Anggaran
        </button>
      </div>

      {formMsg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-medium ${
            formMsg.ok
              ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-500/30'
              : 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30'
          }`}
        >
          {formMsg.text}
        </div>
      )}

      {/* Overall Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Limit Anggaran</p>
          <p className="text-xl font-bold text-gray-800 dark:text-white mt-1">
            {formatCurrency(totalLimitInDisplay, displayCurrency)}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            ≈ {formatCurrency(convertCurrency(totalLimitInDisplay, displayCurrency, otherCurrency, rate), otherCurrency)}
          </p>
        </div>
        <div className="card">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Terpakai</p>
          <p className="text-xl font-bold text-red-500 mt-1">
            {formatCurrency(totalSpentInDisplay, displayCurrency)}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            ≈ {formatCurrency(convertCurrency(totalSpentInDisplay, displayCurrency, otherCurrency, rate), otherCurrency)}
          </p>
        </div>
        <div className="card">
          <p className="text-xs text-gray-500 dark:text-gray-400">Sisa Anggaran</p>
          <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {formatCurrency(Math.max(0, totalLimitInDisplay - totalSpentInDisplay), displayCurrency)}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            {totalLimitInDisplay > 0
              ? `${Math.min(100, Math.round((totalSpentInDisplay / totalLimitInDisplay) * 100))}% terpakai`
              : '0% terpakai'}
          </p>
        </div>
      </div>

      {/* Budget Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {groupBudgets.map(b => {
          const spentDisplay = convertCurrency(b.spent, b.currency, displayCurrency, rate);
          const limitDisplay = convertCurrency(b.limit, b.currency, displayCurrency, rate);
          const pct = limitDisplay > 0 ? Math.min((spentDisplay / limitDisplay) * 100, 100) : 0;
          const color = pct > 90 ? '#FF6B6B' : pct > 70 ? '#F59E0B' : '#6C63FF';
          const isEditing = editingId === b.id;

          return (
            <div key={b.id} className="card space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ background: categoryColor[b.category] + '25' }}
                  >
                    <div className="w-3 h-3 rounded-full" style={{ background: categoryColor[b.category] }} />
                  </div>
                  <span className="font-semibold text-gray-800 dark:text-white text-sm">
                    {categoryLabel[b.category]}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold mr-1" style={{ color }}>
                    {pct.toFixed(0)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(b.id);
                      setEditValue(
                        displayCurrency === 'IDR'
                          ? String(Math.round(limitDisplay))
                          : limitDisplay.toFixed(2)
                      );
                    }}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-500 hover:bg-gray-100 dark:hover:bg-white/10"
                    title="Edit limit anggaran"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBudget(b.id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                    title="Hapus anggaran"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {isEditing ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={displayCurrency === 'MYR' ? '0.01' : '1'}
                    step={displayCurrency === 'MYR' ? '0.01' : '1'}
                    value={editValue}
                    onChange={e => setEditValue(e.target.value)}
                    className="flex-1 border border-indigo-400 dark:bg-white/5 dark:text-white rounded-xl px-3 py-1.5 text-sm font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveEdit(b)}
                    className="p-2 rounded-xl bg-green-600 text-white"
                  >
                    <Check size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="p-2 rounded-xl bg-gray-200 dark:bg-white/10 text-gray-600 dark:text-gray-300"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="h-2 bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
                    <div>
                      <span>
                        Terpakai:{' '}
                        <strong className="text-gray-800 dark:text-white">
                          {formatCurrency(spentDisplay, displayCurrency)}
                        </strong>
                      </span>
                      <span className="block text-[11px] text-gray-400">
                        ≈ {formatCurrency(convertCurrency(spentDisplay, displayCurrency, otherCurrency, rate), otherCurrency)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span>
                        Limit:{' '}
                        <strong className="text-gray-800 dark:text-white">
                          {formatCurrency(limitDisplay, displayCurrency)}
                        </strong>
                      </span>
                      <span className="block text-[11px] text-gray-400">
                        ≈ {formatCurrency(convertCurrency(limitDisplay, displayCurrency, otherCurrency, rate), otherCurrency)}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}
        {groupBudgets.length === 0 && (
          <p className="text-gray-400 col-span-2 text-center py-8">
            Belum ada anggaran untuk grup ini. Klik <strong>Tambah Anggaran</strong> untuk memulai.
          </p>
        )}
      </div>

      {/* Add Budget Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E1D30] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-white/10">
              <div>
                <h3 className="font-bold text-gray-800 dark:text-white">Tambah Anggaran Baru</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {activeGroup?.name} (Base: {groupCurrency})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddBudget} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Kategori Pengeluaran
                </label>
                <select
                  value={newCategory}
                  onChange={e => setNewCategory(e.target.value as ExpenseCategory)}
                  className="w-full border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3 py-2.5 text-sm"
                >
                  {ALL_CATEGORIES.map(c => (
                    <option key={c} value={c}>
                      {categoryLabel[c]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Batas / Limit Anggaran
                  </label>
                  <div className="flex bg-gray-100 dark:bg-white/10 rounded-lg p-0.5 text-xs font-semibold">
                    {(['IDR', 'MYR'] as const).map(c => (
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
                  min={inputCurrency === 'MYR' ? '0.01' : '1'}
                  step={inputCurrency === 'MYR' ? '0.01' : '1'}
                  value={newLimit}
                  onChange={e => setNewLimit(e.target.value)}
                  placeholder={inputCurrency === 'MYR' ? '100.00' : '300000'}
                  required
                  className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-4 py-2.5 text-sm font-semibold"
                />
                {numericNewLimit > 0 && (
                  <p className="mt-1.5 text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                    <ArrowRightLeft size={12} />
                    Setara {formatCurrency(previewOtherVal, previewOtherCur)} (Kurs Global: 1 MYR = {rate.toLocaleString('id-ID')} IDR)
                  </p>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-white/20 text-sm text-gray-600 dark:text-gray-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold"
                >
                  Simpan Anggaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
