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

type Screen =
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
  const { isAuthenticated } = useApp();
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard');

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen flex bg-[#F5F6FA] dark:bg-[#12111F] text-gray-800 dark:text-white">
      <Sidebar activeScreen={activeScreen} onNavigate={setActiveScreen} />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar title={SCREEN_TITLES[activeScreen]} />
        <main className="flex-1 overflow-y-auto">
          {activeScreen === 'dashboard' && <DashboardScreen />}
          {activeScreen === 'shared' && <SharedPoolScreen />}
          {activeScreen === 'dues' && <MonthlyDuesScreen />}
          {activeScreen === 'personal' && <PersonalWalletScreen />}
          {activeScreen === 'budgets' && <BudgetsScreen />}
          {activeScreen === 'inventory' && <InventoryScreen />}
          {activeScreen === 'reports' && <ReportsScreen />}
          {activeScreen === 'settings' && <SettingsScreen />}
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
