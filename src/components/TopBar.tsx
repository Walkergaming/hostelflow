import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { getInitials } from '../utils/formatters';
import { Bell, Globe, RefreshCw } from 'lucide-react';

export default function TopBar({ title }: { title: string }) {
  const {
    currentUser,
    isTreasurer,
    displayCurrency,
    setDisplayCurrency,
    globalExchangeRate,
    isLoadingRate,
    refreshGlobalRate,
    backendOnline,
  } = useApp();
  const [hour] = useState(() => new Date().getHours());

  if (!currentUser) return null;

  const greeting = hour < 12 ? 'Selamat Pagi' : hour < 17 ? 'Selamat Siang' : 'Selamat Malam';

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
              ? 'Terhubung ke backend Node.js (sinkronisasi multi-perangkat aktif)'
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

        {/* Notification bell */}
        <button className="relative w-10 h-10 flex items-center justify-center rounded-xl bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/15 transition">
          <Bell size={18} />
          <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full" />
        </button>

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
            <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
              {currentUser.roomNumber}
              {isTreasurer && <span className="text-yellow-500">👑</span>}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
