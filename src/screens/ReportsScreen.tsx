import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  categoryLabel,
  categoryColor,
  monthLabel,
  convertCurrency,
  formatDate,
} from '../utils/formatters';
import type { Currency } from '../types';
import { getStockAlertStatus, getUnitLabel } from '../utils/inventoryMeta';
import { getCurrentMonthKey } from '../utils/dates';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import {
  Send,
  Copy,
  Check,
  Download,
  Mail,
  MessageCircle,
  Users,
  FileText,
  ExternalLink,
} from 'lucide-react';

export default function ReportsScreen() {
  const {
    activeGroup,
    activeGroupMembers,
    transactions,
    contributions,
    inventoryItems,
    displayCurrency,
    globalExchangeRate,
    currentUser,
    isTreasurer,
    isGroupAdmin,
  } = useApp();

  const cur: Currency = displayCurrency;
  const otherCur: Currency = cur === 'IDR' ? 'MYR' : 'IDR';
  const rate = globalExchangeRate.rate;
  const currentMonth = getCurrentMonthKey();

  const [sendTargetMode, setSendTargetMode] = useState<'group' | 'contact'>('group');
  const [waGroupLink, setWaGroupLink] = useState('');
  const [targetWaPhone, setTargetWaPhone] = useState('');
  const [targetEmail, setTargetEmail] = useState('');
  const [copied, setCopied] = useState(false);
  const [sendFeedback, setSendFeedback] = useState('');

  const groupTx = useMemo(
    () => transactions.filter(t => t.groupId === activeGroup?.id),
    [transactions, activeGroup]
  );

  const catData = useMemo(() => {
    const map: Record<string, number> = {};
    groupTx
      .filter(t => t.type === 'expense')
      .forEach(t => {
        map[t.category] = (map[t.category] ?? 0) + convertCurrency(t.amount, t.currency, cur, rate);
      });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, val]) => ({
        name: categoryLabel[cat as keyof typeof categoryLabel] ?? cat,
        value: val,
        color: categoryColor[cat as keyof typeof categoryColor] ?? '#ccc',
      }));
  }, [groupTx, cur, rate]);

  const groupContribs = useMemo(
    () => contributions.filter(c => c.groupId === activeGroup?.id && c.month === currentMonth),
    [contributions, activeGroup, currentMonth]
  );

  const paidContribs = groupContribs.filter(c => c.status === 'paid');
  const unpaidContribs = groupContribs.filter(c => c.status !== 'paid');

  const totalCollected = paidContribs.reduce(
    (s, c) => s + convertCurrency(c.amount, c.currency, cur, rate),
    0
  );
  const totalExpenses = groupTx
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + convertCurrency(t.amount, t.currency, cur, rate), 0);
  const netBalance = totalCollected - totalExpenses;

  const groupInventoryAlerts = useMemo(
    () =>
      inventoryItems.filter(
        i => i.groupId === activeGroup?.id && (i.condition === 'needs_repair' || i.condition === 'broken')
      ),
    [inventoryItems, activeGroup]
  );

  const groupLowStockAlerts = useMemo(
    () =>
      inventoryItems.filter(i => {
        if (i.groupId !== activeGroup?.id) return false;
        const status = getStockAlertStatus(i.quantity, i.minStock);
        return status === 'habis' || status === 'perlu_restock';
      }),
    [inventoryItems, activeGroup]
  );

  const reportText = useMemo(() => {
    if (!activeGroup) return '';
    const paidNames = paidContribs
      .map(c => activeGroupMembers.find(m => m.id === c.userId)?.name)
      .filter(Boolean)
      .join(', ');
    const unpaidNames = unpaidContribs
      .map(c => activeGroupMembers.find(m => m.id === c.userId)?.name)
      .filter(Boolean)
      .join(', ');

    const lines: string[] = [
      `📊 *LAPORAN KEUANGAN & INVENTARIS HOSTEL*`,
      `Grup: *${activeGroup.name}* (${activeGroupMembers.length} Penghuni)`,
      `Periode: *${monthLabel(currentMonth)}*`,
      `Kurs Global: 1 MYR = Rp ${Math.round(rate).toLocaleString('id-ID')}`,
      `-----------------------------------------`,
      `💰 *RINGKASAN KAS (${cur} / ${otherCur}):*`,
      `• Iuran Terkumpul: ${formatCurrency(totalCollected, cur)} (≈ ${formatCurrency(convertCurrency(totalCollected, cur, otherCur, rate), otherCur)})`,
      `• Total Pengeluaran: ${formatCurrency(totalExpenses, cur)} (≈ ${formatCurrency(convertCurrency(totalExpenses, cur, otherCur, rate), otherCur)})`,
      `• *Sisa Kas: ${netBalance >= 0 ? '' : '-'}${formatCurrency(Math.abs(netBalance), cur)}* (≈ ${formatCurrency(convertCurrency(Math.abs(netBalance), cur, otherCur, rate), otherCur)})`,
      ``,
      `📋 *STATUS IURAN (${paidContribs.length}/${groupContribs.length} Lunas):*`,
      `✅ Lunas: ${paidNames || '-'}`,
      `⏳ Belum Bayar: ${unpaidNames || 'Semua Lunas ✨'}`,
      ``,
      `📂 *PENGELUARAN PER KATEGORI:*`,
    ];

    if (catData.length === 0) {
      lines.push(`• Belum ada pengeluaran tercatat.`);
    } else {
      catData.forEach(c => {
        lines.push(`• ${c.name}: ${formatCurrency(c.value, cur)}`);
      });
    }

    lines.push(``);
    lines.push(`🧾 *TRANSAKSI TERBARU:*`);
    groupTx.slice(-5).reverse().forEach((tx, idx) => {
      const val = convertCurrency(tx.amount, tx.currency, cur, rate);
      const payer = activeGroupMembers.find(m => m.id === tx.paidBy)?.name ?? 'Anggota';
      lines.push(`${idx + 1}. ${formatDate(tx.date)} · ${tx.description} (${formatCurrency(val, cur)}) - ${payer}`);
    });

    if (groupInventoryAlerts.length > 0) {
      lines.push(``);
      lines.push(`🔧 *INVENTARIS PERLU PERHATIAN (${groupInventoryAlerts.length}):*`);
      groupInventoryAlerts.forEach(item => {
        lines.push(`• ${item.name} (${item.location}) - ${item.condition === 'broken' ? 'Rusak' : 'Perlu Perbaikan'}`);
      });
    }

    if (groupLowStockAlerts.length > 0) {
      lines.push(``);
      lines.push(`📦 *PERINGATAN STOK MINIMUM / RESTOCK (${groupLowStockAlerts.length}):*`);
      groupLowStockAlerts.forEach(item => {
        const status = getStockAlertStatus(item.quantity, item.minStock);
        const unitLabel = getUnitLabel(item.unit);
        const label = status === 'habis' ? 'STOK HABIS' : 'PERLU RESTOCK';
        lines.push(
          `• [${label}] ${item.name}: ${item.quantity} ${unitLabel} (Min: ${item.minStock ?? 0} ${unitLabel})`
        );
      });
    }

    lines.push(``);
    lines.push(`Dikirim oleh: ${currentUser?.name ?? 'Penghuni'} via HostelFlow`);
    return lines.join('\n');
  }, [
    activeGroup,
    activeGroupMembers,
    currentMonth,
    rate,
    cur,
    otherCur,
    totalCollected,
    totalExpenses,
    netBalance,
    paidContribs,
    unpaidContribs,
    groupContribs.length,
    catData,
    groupTx,
    groupInventoryAlerts,
    groupLowStockAlerts,
    currentUser?.name,
  ]);

  const showToast = (msg: string) => {
    setSendFeedback(msg);
    setTimeout(() => setSendFeedback(''), 3500);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(reportText);
    setCopied(true);
    showToast('Teks laporan disalin ke clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendWhatsApp = () => {
    const encoded = encodeURIComponent(reportText);
    if (sendTargetMode === 'contact' && targetWaPhone.trim()) {
      const cleanedPhone = targetWaPhone.replace(/[^0-9]/g, '');
      const normalizedPhone = cleanedPhone.startsWith('0')
        ? `62${cleanedPhone.slice(1)}`
        : cleanedPhone;
      window.open(`https://wa.me/${normalizedPhone}?text=${encoded}`, '_blank', 'noopener,noreferrer');
      showToast('Membuka WhatsApp ke nomor tujuan...');
      return;
    }

    // Group mode: open WhatsApp share (or copy + open group invite link if provided)
    if (waGroupLink.trim().startsWith('http')) {
      navigator.clipboard.writeText(reportText);
      window.open(waGroupLink.trim(), '_blank', 'noopener,noreferrer');
      showToast('Teks laporan disalin otomatis & membuka tautan grup WhatsApp!');
      return;
    }

    window.open(`https://wa.me/?text=${encoded}`, '_blank', 'noopener,noreferrer');
    showToast('Membuka WhatsApp — pilih grup hostel tujuan Anda.');
  };

  const handleSendEmail = () => {
    const subject = encodeURIComponent(
      `Laporan Keuangan ${activeGroup?.name ?? 'Hostel'} - ${monthLabel(currentMonth)}`
    );
    const body = encodeURIComponent(reportText.replace(/\*/g, ''));

    if (sendTargetMode === 'contact' && targetEmail.trim()) {
      window.open(`mailto:${encodeURIComponent(targetEmail.trim())}?subject=${subject}&body=${body}`);
      showToast('Membuka aplikasi email ke alamat tujuan...');
      return;
    }

    // Group broadcast: only prefill member emails when caller is group admin or active treasurer
    const canBroadcastMemberEmails = !!(isGroupAdmin || isTreasurer);
    if (canBroadcastMemberEmails) {
      const bcc = activeGroupMembers
        .map(m => m.email)
        .filter(Boolean)
        .join(',');
      window.open(`mailto:?bcc=${encodeURIComponent(bcc)}&subject=${subject}&body=${body}`);
      showToast(`Membuka email ke seluruh anggota grup (${activeGroupMembers.length} orang).`);
    } else {
      window.open(`mailto:?subject=${subject}&body=${body}`);
      showToast('Membuka email dengan isi laporan siap kirim.');
    }
  };

  const handleDownloadCsv = () => {
    const headers = ['Tanggal', 'Deskripsi', 'Kategori', 'Tipe', 'Pembayar', `Nominal (${cur})`, `Setara (${otherCur})`];
    const rows = groupTx.map(tx => {
      const val = convertCurrency(tx.amount, tx.currency, cur, rate);
      const otherVal = convertCurrency(val, cur, otherCur, rate);
      const payer = activeGroupMembers.find(m => m.id === tx.paidBy)?.name ?? tx.paidBy;
      return [
        tx.date,
        `"${tx.description.replace(/"/g, '""')}"`,
        categoryLabel[tx.category],
        tx.type,
        `"${payer}"`,
        cur === 'IDR' ? Math.round(val) : val.toFixed(2),
        otherCur === 'IDR' ? Math.round(otherVal) : otherVal.toFixed(2),
      ];
    });
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-${(activeGroup?.name ?? 'hostel').toLowerCase().replace(/\s+/g, '-')}-${currentMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File CSV laporan berhasil diunduh.');
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-white">Laporan Keuangan</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {monthLabel(currentMonth)} · {activeGroup?.name} · Kurs Global: 1 MYR = Rp {Math.round(rate).toLocaleString('id-ID')}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#1E1D30] border border-gray-200 dark:border-white/15 text-sm font-semibold text-gray-700 dark:text-gray-200 hover:border-indigo-400 transition shadow-xs"
        >
          <Download size={16} className="text-indigo-500" />
          Unduh CSV
        </button>
      </div>

      {/* Summary Cards (Dual Currency) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Dikumpulkan</p>
          <p className="text-2xl font-bold text-green-500 mt-1">{formatCurrency(totalCollected, cur)}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            ≈ {formatCurrency(convertCurrency(totalCollected, cur, otherCur, rate), otherCur)}
          </p>
        </div>
        <div className="card text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Pengeluaran</p>
          <p className="text-2xl font-bold text-red-500 mt-1">{formatCurrency(totalExpenses, cur)}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            ≈ {formatCurrency(convertCurrency(totalExpenses, cur, otherCur, rate), otherCur)}
          </p>
        </div>
        <div className="card text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">Sisa Kas</p>
          <p className={`text-2xl font-bold mt-1 ${netBalance >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-red-500'}`}>
            {netBalance < 0 ? '-' : ''}
            {formatCurrency(Math.abs(netBalance), cur)}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            ≈ {formatCurrency(convertCurrency(Math.abs(netBalance), cur, otherCur, rate), otherCur)}
          </p>
        </div>
      </div>

      {/* Chart + Send Report Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Category BarChart */}
        <div className="card xl:col-span-5">
          <h3 className="font-semibold text-gray-800 dark:text-white mb-4">Pengeluaran per Kategori</h3>
          {catData.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">Belum ada data.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={catData} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => `${(v / 1000).toFixed(0)}K`} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={85} />
                <Tooltip formatter={v => formatCurrency(Number(v ?? 0), cur)} />
                <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                  {catData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Send Report Panel */}
        <div className="card xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-gray-800 dark:text-white flex items-center gap-2">
              <Send size={17} className="text-indigo-500" />
              Kirim Laporan ke Grup atau Kontak
            </h3>

            <div className="flex bg-gray-100 dark:bg-white/10 rounded-xl p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSendTargetMode('group')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                  sendTargetMode === 'group'
                    ? 'bg-indigo-500 text-white shadow'
                    : 'text-gray-600 dark:text-gray-300'
                }`}
              >
                <Users size={13} />
                Kirim via Grup
              </button>
              <button
                type="button"
                onClick={() => setSendTargetMode('contact')}
                className={`px-3 py-1.5 rounded-lg transition ${
                  sendTargetMode === 'contact'
                    ? 'bg-indigo-500 text-white shadow'
                    : 'text-gray-600 dark:text-gray-300'
                }`}
              >
                Kontak Tertentu
              </button>
            </div>
          </div>

          {sendTargetMode === 'group' ? (
            <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 space-y-2.5">
              <p className="text-xs text-indigo-800 dark:text-indigo-200 leading-relaxed">
                Kirim langsung rekap kas, status iuran, dan inventaris ke <strong>Grup WhatsApp Hostel</strong> atau broadcast via Email ke seluruh anggota grup.
              </p>
              <div>
                <label className="block text-[11px] font-medium text-indigo-700 dark:text-indigo-300 mb-1">
                  Link Grup WhatsApp (Opsional — jika diisi, teks laporan disalin &amp; langsung membuka grup)
                </label>
                <input
                  type="url"
                  value={waGroupLink}
                  onChange={e => setWaGroupLink(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full border border-indigo-200 dark:border-white/15 bg-white dark:bg-[#12111F] text-gray-800 dark:text-white rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                  No. WhatsApp Tujuan (Opsional)
                </label>
                <input
                  type="text"
                  value={targetWaPhone}
                  onChange={e => setTargetWaPhone(e.target.value)}
                  placeholder="0812... atau +6012..."
                  className="w-full border border-gray-200 dark:border-white/15 bg-white dark:bg-[#12111F] text-gray-800 dark:text-white rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                  Email Tujuan (Opsional)
                </label>
                <input
                  type="email"
                  value={targetEmail}
                  onChange={e => setTargetEmail(e.target.value)}
                  placeholder="tujuan@email.com"
                  className="w-full border border-gray-200 dark:border-white/15 bg-white dark:bg-[#12111F] text-gray-800 dark:text-white rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}

          {/* Preview Box */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                <FileText size={13} />
                Pratinjau Isi Laporan
              </span>
              <span className="text-[11px] text-gray-400">Dual Currency ({cur} &amp; {otherCur})</span>
            </div>
            <pre className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#12111F] border border-gray-200 dark:border-white/10 text-xs font-mono text-gray-700 dark:text-gray-200 whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
              {reportText}
            </pre>
          </div>

          {sendFeedback && (
            <div className="rounded-xl px-3.5 py-2.5 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 text-green-700 dark:text-green-300 text-xs font-medium">
              {sendFeedback}
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold transition shadow-xs"
            >
              <MessageCircle size={15} />
              <span>
                {sendTargetMode === 'group'
                  ? waGroupLink.trim()
                    ? 'Salin & Buka Grup WA'
                    : 'Kirim ke Grup WA'
                  : 'Kirim WhatsApp'}
              </span>
              <ExternalLink size={12} />
            </button>

            <button
              type="button"
              onClick={handleSendEmail}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-semibold transition shadow-xs"
            >
              <Mail size={15} />
              <span>
                {sendTargetMode === 'group'
                  ? 'Email ke Grup'
                  : 'Kirim Email'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-gray-200 dark:border-white/20 hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-200 text-xs font-semibold transition"
            >
              {copied ? <Check size={15} className="text-green-500" /> : <Copy size={15} />}
              <span>{copied ? 'Tersalin!' : 'Salin Teks'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
