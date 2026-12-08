import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { convertCurrency, formatCurrency, getInitials, monthLabel } from '../../utils/formatters';
import { CheckCircle2, X, ShieldAlert } from 'lucide-react';

interface PayDueModalProps {
  userId: string;
  month: string;
  onClose: () => void;
}

export default function PayDueModal({ userId, month, onClose }: PayDueModalProps) {
  const { activeGroup, users, currentUser, isTreasurer, payContribution, globalExchangeRate } = useApp();
  const [method, setMethod] = useState('Transfer Bank / QRIS');

  if (!activeGroup || !currentUser) return null;

  const targetUser = users.find((u) => u.id === userId);
  const canPay = isTreasurer || currentUser.role === 'admin' || userId === currentUser.id;
  const cur = activeGroup.currency;
  const otherCur = cur === 'IDR' ? 'MYR' : 'IDR';
  const converted = convertCurrency(activeGroup.monthlyDue, cur, otherCur, globalExchangeRate.rate);

  const handleConfirm = async () => {
    if (!canPay) return;
    await payContribution(userId, activeGroup.id, month);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#1E1D30] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-white/10">
          <div>
            <h3 className="font-bold text-gray-800 dark:text-white">Konfirmasi Pembayaran Iuran</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {monthLabel(month)} · {activeGroup.name}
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

        <div className="p-5 space-y-4">
          {targetUser && (
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold"
                  style={{ background: targetUser.avatarColor }}
                >
                  {getInitials(targetUser.name)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-800 dark:text-white">{targetUser.name}</p>
                  <p className="text-xs text-gray-400">Kamar {targetUser.roomNumber}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                  {formatCurrency(activeGroup.monthlyDue, cur)}
                </p>
                <p className="text-xs text-gray-400">≈ {formatCurrency(converted, otherCur)}</p>
              </div>
            </div>
          )}

          {!canPay ? (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-300 text-xs">
              <ShieldAlert size={16} />
              <span>Anda hanya dapat membayar iuran akun Anda sendiri.</span>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Metode Pembayaran
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="w-full border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3 py-2.5 text-sm"
                >
                  <option value="Transfer Bank / QRIS">Transfer Bank / QRIS (IDR)</option>
                  <option value="DuitNow QR / Maybank">DuitNow QR / Maybank (MYR)</option>
                  <option value="Tunai ke Bendahara">Tunai ke Bendahara</option>
                </select>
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
                  type="button"
                  onClick={handleConfirm}
                  className="flex-1 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 size={16} />
                  Tandai Lunas
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
