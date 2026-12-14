import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatCurrency, getInitials } from '../utils/formatters';
import { getCurrentMonthKey } from '../utils/dates';
import { getStockAlertStatus } from '../utils/inventoryMeta';
import type { Screen } from '../App';
import {
  Bell,
  Globe,
  RefreshCw,
  CheckCheck,
  AlertCircle,
  Wallet,
  Package,
  BarChart3,
  Clock,
  CheckCircle2,
  X,
} from 'lucide-react';

interface NotifItem {
  id: string;
  title: string;
  desc: string;
  severity: 'danger' | 'warning' | 'info';
  targetScreen: Screen;
  category: 'dues' | 'shared' | 'inventory' | 'budgets';
}

export default function TopBar({
  title,
  onNavigate,
}: {
  title: string;
  onNavigate?: (screen: Screen) => void;
}) {
  const {
    currentUser,
    activeGroup,
    isTreasurer,
    isGroupAdmin,
    displayCurrency,
    setDisplayCurrency,
    globalExchangeRate,
    isLoadingRate,
    refreshGlobalRate,
    backendOnline,
    contributions,
    transactions,
    inventoryItems,
    budgets,
  } = useApp();

  const [hour] = useState(() => new Date().getHours());
  const [notifOpen, setNotifOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  const notifications = useMemo<NotifItem[]>(() => {
    if (!currentUser || !activeGroup) return [];
    const list: NotifItem[] = [];
    const currentMonth = getCurrentMonthKey();

    // 1. Personal unpaid due this month
    const myDue = contributions.find(
      c => c.groupId === activeGroup.id && c.userId === currentUser.id && c.month === currentMonth
    );
    if (myDue && myDue.status !== 'paid') {
      list.push({
        id: `due-me-${activeGroup.id}-${currentMonth}`,
        title: 'Iuran Bulanan Belum Lunas',
        desc: `Iuran Anda sebesar ${formatCurrency(myDue.amount, myDue.currency)} untuk periode ${currentMonth} menunggu pembayaran.`,
        severity: 'warning',
        targetScreen: 'dues',
        category: 'dues',
      });
    }

    // 2. Group unpaid dues summary for Admin / Treasurer
    if (isGroupAdmin || isTreasurer) {
      const unpaidCount = contributions.filter(
        c => c.groupId === activeGroup.id && c.month === currentMonth && c.status !== 'paid'
      ).length;
      if (unpaidCount > 0) {
        list.push({
          id: `due-group-${activeGroup.id}-${currentMonth}-${unpaidCount}`,
          title: `${unpaidCount} Anggota Belum Bayar Iuran`,
          desc: `Perlu penagihan atau konfirmasi iuran bulan ${currentMonth} di grup ${activeGroup.name}.`,
          severity: 'info',
          targetScreen: 'dues',
          category: 'dues',
        });
      }
    }

    // 3. Unreimbursed personal talangan in shared pool
    const pendingTalangan = transactions.filter(
      t =>
        t.groupId === activeGroup.id &&
        t.type === 'expense' &&
        t.paymentSource === 'talangan_pribadi' &&
        !t.isReimbursed
    );
    if (pendingTalangan.length > 0) {
      list.push({
        id: `talangan-${activeGroup.id}-${pendingTalangan.length}`,
        title: `${pendingTalangan.length} Talangan Menunggu Diganti`,
        desc: 'Terdapat pembelian dana talangan pribadi yang perlu diganti dari Kas Bersama.',
        severity: 'warning',
        targetScreen: 'shared',
        category: 'shared',
      });
    }

    // 4. Out-of-stock / low-stock inventory items
    const groupInv = inventoryItems.filter(i => i.groupId === activeGroup.id);
    const outOfStock = groupInv.filter(i => getStockAlertStatus(i.quantity, i.minStock) === 'habis');
    const lowStock = groupInv.filter(i => getStockAlertStatus(i.quantity, i.minStock) === 'perlu_restock');
    const damaged = groupInv.filter(i => i.condition === 'broken' || i.condition === 'needs_repair');

    if (outOfStock.length > 0) {
      list.push({
        id: `inv-habis-${activeGroup.id}-${outOfStock.length}`,
        title: `${outOfStock.length} Barang Inventaris Habis`,
        desc: `${outOfStock.slice(0, 2).map(i => i.name).join(', ')}${outOfStock.length > 2 ? ', ...' : ''} perlu segera di-restock.`,
        severity: 'danger',
        targetScreen: 'inventory',
        category: 'inventory',
      });
    } else if (lowStock.length > 0) {
      list.push({
        id: `inv-low-${activeGroup.id}-${lowStock.length}`,
        title: `${lowStock.length} Barang Mencapai Stok Minimum`,
        desc: `${lowStock.slice(0, 2).map(i => i.name).join(', ')}${lowStock.length > 2 ? ', ...' : ''} mendekati batas restock.`,
        severity: 'warning',
        targetScreen: 'inventory',
        category: 'inventory',
      });
    }

    if (damaged.length > 0) {
      list.push({
        id: `inv-dmg-${activeGroup.id}-${damaged.length}`,
        title: `${damaged.length} Inventaris Perlu Perbaikan`,
        desc: `${damaged.slice(0, 2).map(i => i.name).join(', ')} berstatus rusak atau perlu perbaikan.`,
        severity: 'danger',
        targetScreen: 'inventory',
        category: 'inventory',
      });
    }

    // 5. Budget warning >= 85%
    const nearLimitBudgets = budgets.filter(
      b => b.groupId === activeGroup.id && b.limit > 0 && b.spent / b.limit >= 0.85
    );
    if (nearLimitBudgets.length > 0) {
      list.push({
        id: `budget-warn-${activeGroup.id}-${nearLimitBudgets.length}`,
        title: `${nearLimitBudgets.length} Pos Anggaran Hampir Habis`,
        desc: 'Pemakaian anggaran sudah mencapai atau melewati 85% dari batas bulan ini.',
        severity: 'warning',
        targetScreen: 'budgets',
        category: 'budgets',
      });
    }

    return list;
  }, [currentUser, activeGroup, isGroupAdmin, isTreasurer, contributions, transactions, inventoryItems, budgets]);

  if (!currentUser) return null;

  const unreadNotifications = notifications.filter(n => !dismissedIds.includes(n.id));
  const unreadCount = unreadNotifications.length;
  const greeting = hour < 12 ? 'Selamat Pagi' : hour < 17 ? 'Selamat Siang' : 'Selamat Malam';

  const markAllRead = () => {
    setDismissedIds(prev => Array.from(new Set([...prev, ...notifications.map(n => n.id)])));
  };

  const handleOpenNotification = (item: NotifItem) => {
    setDismissedIds(prev => (prev.includes(item.id) ? prev : [...prev, item.id]));
    setNotifOpen(false);
    onNavigate?.(item.targetScreen);
  };

  const categoryIcon = (cat: NotifItem['category']) => {
    if (cat === 'dues') return Clock;
    if (cat === 'shared') return Wallet;
    if (cat === 'inventory') return Package;
    return BarChart3;
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-white dark:bg-[#1E1D30] border-b border-gray-100 dark:border-white/10">
      <div>
        <h2 className="text-lg font-bold text-gray-800 dark:text-white">{title}</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">{greeting}, {currentUser.name.split(' ')[0]}! 👋</p>
      </div>

      <div className="flex items-center gap-3">
        {/* Backend Sync Status Pill */}
        <div
          title={
            backendOnline
              ? 'Terhubung ke backend API (sinkronisasi multi-perangkat aktif)'
              : 'Backend offline — berjalan dalam mode penyimpanan lokal'
          }
          className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold ${
            backendOnline
              ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              backendOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
            }`}
          />
          <span>{backendOnline ? 'Server Aktif' : 'Mode Lokal'}</span>
        </div>

        {/* Global Live Exchange Rate Pill */}
        <button
          type="button"
          onClick={refreshGlobalRate}
          disabled={isLoadingRate}
          title="Kurs global MYR/IDR aktif — klik untuk memperbarui"
          className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-white/15 transition"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              globalExchangeRate.isLive ? 'bg-green-500 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <span>1 MYR = Rp {Math.round(globalExchangeRate.rate).toLocaleString('id-ID')}</span>
          <RefreshCw size={12} className={`text-gray-400 ${isLoadingRate ? 'animate-spin' : ''}`} />
        </button>

        {/* Currency toggle */}
        <div className="flex items-center gap-1 bg-gray-100 dark:bg-white/10 rounded-xl p-1">
          {(['IDR', 'MYR'] as const).map(c => (
            <button
              key={c}
              onClick={() => setDisplayCurrency(c)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                displayCurrency === c
                  ? 'bg-indigo-500 text-white shadow'
                  : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/10'
              }`}
            >
              <Globe size={12} />
              {c}
            </button>
          ))}
        </div>

        {/* Interactive Notification bell + Popover */}
        <div ref={notifContainerRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen(o => !o)}
            aria-label="Notifikasi"
            aria-expanded={notifOpen}
            className={`relative w-10 h-10 flex items-center justify-center rounded-xl transition ${
              notifOpen
                ? 'bg-indigo-500 text-white shadow'
                : 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/15'
            }`}
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#1E1D30] rounded-2xl shadow-2xl border border-gray-200 dark:border-white/15 z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-white/10">
                <div>
                  <h4 className="text-sm font-bold text-gray-800 dark:text-white flex items-center gap-1.5">
                    Notifikasi
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                        {unreadCount} baru
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-gray-400">
                    {activeGroup ? activeGroup.name : 'Belum ada grup aktif'}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      title="Tandai semua dibaca"
                      className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition"
                    >
                      <CheckCheck size={13} />
                      Dibaca
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-white/5">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
                      <CheckCircle2 size={20} />
                    </div>
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                      Tidak ada notifikasi saat ini
                    </p>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      {activeGroup
                        ? 'Iuran, talangan kas bersama, anggaran, dan stok inventaris grup dalam kondisi aman.'
                        : 'Silakan buat atau gabung grup hostel di Pengaturan untuk mulai memantau aktivitas grup.'}
                    </p>
                  </div>
                ) : (
                  notifications.map(item => {
                    const Icon = categoryIcon(item.category);
                    const isRead = dismissedIds.includes(item.id);
                    const colorCls =
                      item.severity === 'danger'
                        ? 'bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-300'
                        : item.severity === 'warning'
                        ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300'
                        : 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleOpenNotification(item)}
                        className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-gray-50 dark:hover:bg-white/5 transition ${
                          isRead ? 'opacity-60' : ''
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${colorCls}`}>
                          {item.severity === 'danger' ? <AlertCircle size={15} /> : <Icon size={15} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-gray-800 dark:text-white truncate">
                              {item.title}
                            </p>
                            {!isRead && <span className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />}
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-snug">
                            {item.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* User profile pill – private, no dropdown, no switching */}
        <div className="flex items-center gap-2.5 bg-gray-100 dark:bg-white/10 rounded-xl px-3 py-2">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold"
            style={{ background: currentUser.avatarColor }}
          >
            {getInitials(currentUser.name)}
          </div>
          <div className="hidden sm:block">
            <div className="text-sm font-semibold text-gray-800 dark:text-white leading-tight">
              {currentUser.name.split(' ')[0]}
            </div>
            <div className="text-xs text-indigo-500 dark:text-indigo-400 leading-tight">
              {isGroupAdmin ? 'Admin Grup' : isTreasurer ? '👑 Bendahara' : `Kamar ${currentUser.roomNumber}`}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
