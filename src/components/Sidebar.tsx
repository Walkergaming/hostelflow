import React from 'react';
import { useApp } from '../context/AppContext';
import { getInitials } from '../utils/formatters';
import {
  LayoutDashboard, Users, Wallet, TrendingUp, Package,
  BarChart3, Settings, LogOut, Sun, Moon, ChevronDown,
} from 'lucide-react';

type Screen =
  | 'dashboard' | 'shared' | 'dues' | 'personal'
  | 'budgets' | 'inventory' | 'reports' | 'settings';

interface SidebarProps {
  activeScreen: Screen;
  onNavigate: (s: Screen) => void;
}

const NAV: { id: Screen; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Dashboard',      icon: LayoutDashboard },
  { id: 'shared',    label: 'Kas Bersama',    icon: Users           },
  { id: 'dues',      label: 'Iuran Bulanan',  icon: TrendingUp      },
  { id: 'personal',  label: 'Dompet Pribadi', icon: Wallet          },
  { id: 'budgets',   label: 'Anggaran',        icon: BarChart3       },
  { id: 'inventory', label: 'Inventaris',     icon: Package         },
  { id: 'reports',   label: 'Laporan',        icon: BarChart3       },
  { id: 'settings',  label: 'Pengaturan',     icon: Settings        },
];

export default function Sidebar({ activeScreen, onNavigate }: SidebarProps) {
  const { currentUser, activeGroup, groups, setActiveGroupId, darkMode, toggleDarkMode, logout, isTreasurer } = useApp();
  const [groupOpen, setGroupOpen] = React.useState(false);

  if (!currentUser) return null;

  const userGroups = groups.filter(g => g.memberIds.includes(currentUser.id));

  return (
    <aside
      style={{ background: '#0E0C20', minHeight: '100vh', width: 240 }}
      className="flex flex-col flex-shrink-0"
    >
      {/* Brand */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500 flex items-center justify-center shadow">
            <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white" stroke="currentColor" strokeWidth="2.5">
              <path d="M3 12L12 3l9 9v9H3v-9z" strokeLinejoin="round" />
              <path d="M9 21V12h6v9" />
            </svg>
          </div>
          <div>
            <div className="text-white font-bold text-sm leading-tight">HostelFlow</div>
            <div className="text-indigo-400 text-xs">Finance & Inventory</div>
          </div>
        </div>
      </div>

      {/* Group switcher */}
      <div className="px-4 py-3 border-b border-white/10 relative">
        <button
          onClick={() => setGroupOpen(o => !o)}
          className="w-full flex items-center justify-between bg-white/10 hover:bg-white/15 rounded-xl px-3 py-2 transition text-left"
        >
          <div>
            <div className="text-white text-xs font-semibold truncate max-w-[140px]">{activeGroup?.name ?? '—'}</div>
            <div className="text-indigo-400 text-xs">{activeGroup?.currency ?? ''}</div>
          </div>
          <ChevronDown size={14} className={`text-indigo-400 transition-transform ${groupOpen ? 'rotate-180' : ''}`} />
        </button>
        {groupOpen && (
          <div className="absolute left-4 right-4 top-full mt-1 bg-[#1a1830] rounded-xl border border-white/10 shadow-xl z-50 overflow-hidden">
            {userGroups.map(g => (
              <button
                key={g.id}
                onClick={() => { setActiveGroupId(g.id); setGroupOpen(false); }}
                className={`w-full text-left px-4 py-3 text-sm transition hover:bg-white/10 ${g.id === activeGroup?.id ? 'text-indigo-400 font-semibold' : 'text-white/80'}`}
              >
                <div className="font-medium">{g.name}</div>
                <div className="text-xs text-indigo-400 opacity-70">{g.currency} · {g.memberIds.length} penghuni</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV.map(item => {
          const Icon = item.icon;
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                active
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                  : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon size={18} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Bottom: user info + theme + logout */}
      <div className="border-t border-white/10 p-4 space-y-3">
        {/* User pill – read-only, no switching */}
        <div className="flex items-center gap-3 bg-white/5 rounded-xl px-3 py-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
            style={{ background: currentUser.avatarColor }}
          >
            {getInitials(currentUser.name)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-white text-xs font-semibold truncate">{currentUser.name}</div>
            <div className="text-indigo-400 text-xs flex items-center gap-1">
              {currentUser.roomNumber}
              {isTreasurer && (
                <span className="inline-flex items-center gap-0.5 ml-1 text-yellow-400">
                  <span>👑</span>
                  <span className="text-xs">Bendahara</span>
                </span>
              )}
              {currentUser.role === 'admin' && (
                <span className="inline-flex items-center ml-1 bg-indigo-500/30 text-indigo-300 rounded px-1 text-[10px] font-semibold">
                  ADMIN
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={toggleDarkMode}
            className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition text-xs"
          >
            {darkMode ? <Sun size={15} /> : <Moon size={15} />}
            {darkMode ? 'Light' : 'Dark'}
          </button>
          <button
            onClick={logout}
            className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-red-400/80 hover:text-red-400 hover:bg-red-500/10 transition text-xs"
          >
            <LogOut size={15} />
            Keluar
          </button>
        </div>
      </div>
    </aside>
  );
}
