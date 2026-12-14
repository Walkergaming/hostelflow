import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import AuthScreen from './screens/AuthScreen';
import DashboardScreen from './screens/DashboardScreen';
import SharedPoolScreen from './screens/SharedPoolScreen';
import MonthlyDuesScreen from './screens/MonthlyDuesScreen';
import PersonalWalletScreen from './screens/PersonalWalletScreen';
import BudgetsScreen from './screens/BudgetsScreen';
import InventoryScreen from './screens/InventoryScreen';
import ReportsScreen from './screens/ReportsScreen';
import SettingsScreen from './screens/SettingsScreen';
import { Building2, ArrowRight } from 'lucide-react';

export type Screen =
  | 'dashboard'
  | 'shared'
  | 'dues'
  | 'personal'
  | 'budgets'
  | 'inventory'
  | 'reports'
  | 'settings';

const SCREEN_TITLES: Record<Screen, string> = {
  dashboard: 'Dashboard Overview',
  shared: 'Kas Bersama',
  dues: 'Iuran Bulanan',
  personal: 'Dompet Pribadi',
  budgets: 'Anggaran',
  inventory: 'Inventaris',
  reports: 'Laporan Keuangan',
  settings: 'Pengaturan',
};

function AppShell() {
  const { isAuthenticated, isHydrating, activeGroup } = useApp();
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard');

  if (isHydrating && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0E0C20] text-white">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-indigo-200">Memulihkan sesi Anda...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  const requiresGroup = activeScreen !== 'settings' && activeScreen !== 'personal';

  return (
    <div className="min-h-screen flex bg-[#F5F6FA] dark:bg-[#12111F] text-gray-800 dark:text-white">
      <Sidebar activeScreen={activeScreen} onNavigate={setActiveScreen} />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar title={SCREEN_TITLES[activeScreen]} onNavigate={setActiveScreen} />
        <main className="flex-1 overflow-y-auto">
          {!activeGroup && requiresGroup ? (
            <div className="p-6 max-w-xl mx-auto mt-10">
              <div className="card text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center mx-auto">
                  <Building2 size={24} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-gray-800 dark:text-white">Belum Ada Grup Hostel Aktif</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Anda belum tergabung dalam grup hostel mana pun. Buat grup baru (otomatis sebagai Admin) atau gabung menggunakan kode undangan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveScreen('settings')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold transition"
                >
                  Buka Pengaturan Grup
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeScreen === 'dashboard' && <DashboardScreen />}
              {activeScreen === 'shared' && <SharedPoolScreen />}
              {activeScreen === 'dues' && <MonthlyDuesScreen />}
              {activeScreen === 'personal' && <PersonalWalletScreen />}
              {activeScreen === 'budgets' && <BudgetsScreen />}
              {activeScreen === 'inventory' && <InventoryScreen />}
              {activeScreen === 'reports' && <ReportsScreen />}
              {activeScreen === 'settings' && <SettingsScreen />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
