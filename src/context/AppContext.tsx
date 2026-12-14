import { createContext, useContext, useState, useCallback, useEffect, useMemo, type ReactNode } from 'react';
import type {
  User, Group, Transaction, PersonalTransaction,
  Contribution, InventoryItem, Budget, Currency, ActionResult,
  RegisterInput, CreateGroupInput, ExpenseCategory, PaymentSource,
} from '../types';
import { getCurrentMonthKey } from '../utils/dates';
import { convertCurrency } from '../utils/formatters';
import {
  fetchGlobalExchangeRate,
  loadCachedGlobalRate,
  type GlobalExchangeRate,
} from '../utils/exchangeRates';

// ─── Storage & API Helpers ────────────────────────────────────────────────────

const STORAGE_PREFIX = 'hostelflow_prod_v1_';
const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const AVATAR_PALETTE = [
  '#6C63FF', '#FF6B6B', '#4ECDC4', '#F59E0B',
  '#10B981', '#EC4899', '#3B82F6', '#8B5CF6',
];

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `HST-${suffix}`;
}

interface BackendDbState {
  users: User[];
  groups: Group[];
  transactions: Transaction[];
  personalTransactions: PersonalTransaction[];
  contributions: Contribution[];
  inventoryItems: InventoryItem[];
  budgets: Budget[];
}

async function apiRequest<T>(url: string, options?: RequestInit): Promise<{ ok: boolean; data?: T; status: number }> {
  try {
    const res = await fetch(apiUrl(url), {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
    });
    const data = (await res.json().catch(() => ({}))) as T;
    return { ok: res.ok, data, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

// ─── Context shape ────────────────────────────────────────────────────────────

interface AppContextType {
  // Backend & hydration status
  backendOnline: boolean;
  isHydrating: boolean;

  // Auth
  currentUser: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<ActionResult>;
  register: (data: RegisterInput) => Promise<ActionResult>;
  logout: () => void;
  changePassword: (oldPassword: string, newPassword: string) => Promise<ActionResult>;

  // Data
  users: User[];
  groups: Group[];
  transactions: Transaction[];
  personalTransactions: PersonalTransaction[];
  contributions: Contribution[];
  inventoryItems: InventoryItem[];
  budgets: Budget[];

  // Active group
  activeGroup: Group | null;
  setActiveGroupId: (id: string) => void;
  activeGroupMembers: User[];

  // Group actions
  createGroup: (data: CreateGroupInput) => Promise<ActionResult>;
  joinGroupByCode: (inviteCode: string) => Promise<ActionResult>;
  deleteGroup: (groupId: string) => Promise<ActionResult>;

  // Convenience flags
  isTreasurer: boolean;
  isGroupAdmin: boolean;

  // Display currency & global live rate
  displayCurrency: Currency;
  setDisplayCurrency: (c: Currency) => void;
  globalExchangeRate: GlobalExchangeRate;
  isLoadingRate: boolean;
  refreshGlobalRate: () => Promise<void>;

  // Mutations
  darkMode: boolean;
  toggleDarkMode: () => void;
  addTransaction: (tx: Omit<Transaction, 'id'>) => Promise<void>;
  reimburseTransaction: (txId: string) => Promise<ActionResult>;
  addPersonalTransaction: (tx: Omit<PersonalTransaction, 'id'>) => Promise<void>;
  payContribution: (userId: string, groupId: string, month: string) => Promise<ActionResult>;
  addBudget: (data: { category: ExpenseCategory; limit: number; currency: Currency; month?: string }) => Promise<ActionResult>;
  updateBudget: (id: string, limit: number) => Promise<ActionResult>;
  deleteBudget: (id: string) => Promise<void>;
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => Promise<void>;
  updateInventoryItem: (id: string, updates: Partial<InventoryItem>) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;
  restockInventoryItem: (
    itemId: string,
    opts: {
      addQuantity: number;
      purchasePrice?: number;
      purchaseCurrency?: Currency;
      paymentSource?: PaymentSource;
      invoiceImageUrl?: string;
    }
  ) => Promise<ActionResult>;
  uploadInvoiceImage: (dataUrl: string, filename?: string) => Promise<string>;

  /**
   * Only the current treasurer or an admin can change the treasurer.
   */
  setGroupTreasurer: (groupId: string, newTreasurerId: string) => Promise<ActionResult>;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AppContext = createContext<AppContextType | null>(null);

export function useApp(): AppContextType {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

// ─── Provider ─────────────────────────────────────────────────────────────────

function isGroupAdminUser(user: User | null | undefined, group: Group | null | undefined): boolean {
  if (!user || !group) return false;
  if (group.adminId) return group.adminId === user.id;
  return user.role === 'admin';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [backendOnline, setBackendOnline] = useState(false);
  const [isHydrating, setIsHydrating] = useState<boolean>(() => !!loadStored<string | null>('session_user', null));

  const [usersState, setUsersState]       = useState<User[]>(() => loadStored<User[]>('users', []));
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => loadStored<string | null>('session_user', null));
  const [groupsState, setGroupsState]     = useState<Group[]>(() => loadStored<Group[]>('groups', []));
  const [txState, setTxState]             = useState<Transaction[]>(() => loadStored<Transaction[]>('tx', []));
  const [personalState, setPersonalState] = useState<PersonalTransaction[]>(() => loadStored<PersonalTransaction[]>('personal', []));
  const [contribState, setContribState]   = useState<Contribution[]>(() => loadStored<Contribution[]>('contrib', []));
  const [invState, setInvState]           = useState<InventoryItem[]>(() => loadStored<InventoryItem[]>('inv', []));
  const [budgetState, setBudgetState]     = useState<Budget[]>(() => loadStored<Budget[]>('budgets', []));
  const [activeGroupIdState, setActiveGroupIdState] = useState<string>(() => loadStored<string>('active_group', ''));
  const [displayCurrency, setDisplayCurrency] = useState<Currency>(() => loadStored<Currency>('currency', 'IDR'));
  const [darkMode, setDarkMode]           = useState<boolean>(() => loadStored<boolean>('dark_mode', false));

  const [globalExchangeRate, setGlobalExchangeRate] = useState<GlobalExchangeRate>(() => loadCachedGlobalRate());
  const [isLoadingRate, setIsLoadingRate] = useState(false);

  const applyServerState = useCallback((state?: BackendDbState) => {
    if (!state) return;
    if (Array.isArray(state.users)) setUsersState(state.users);
    if (Array.isArray(state.groups)) setGroupsState(state.groups);
    if (Array.isArray(state.transactions)) setTxState(state.transactions);
    if (Array.isArray(state.personalTransactions)) setPersonalState(state.personalTransactions);
    if (Array.isArray(state.contributions)) setContribState(state.contributions);
    if (Array.isArray(state.inventoryItems)) setInvState(state.inventoryItems);
    if (Array.isArray(state.budgets)) setBudgetState(state.budgets);
  }, []);

  // Hydrate from backend API on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<BackendDbState>('/api/state');
        if (!active) return;
        if (res.ok && res.data) {
          setBackendOnline(true);
          applyServerState(res.data);
          const storedUid = loadStored<string | null>('session_user', null);
          if (storedUid && !res.data.users.some(u => u.id === storedUid)) {
            setCurrentUserId(null);
            setActiveGroupIdState('');
          }
        } else {
          setBackendOnline(false);
        }
      } finally {
        if (active) setIsHydrating(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyServerState]);

  const refreshGlobalRate = useCallback(async () => {
    setIsLoadingRate(true);
    try {
      const latest = await fetchGlobalExchangeRate();
      setGlobalExchangeRate(latest);
      setGroupsState(prev => prev.map(g => ({ ...g, exchangeRate: latest.rate })));
    } finally {
      setIsLoadingRate(false);
    }
  }, []);

  useEffect(() => {
    refreshGlobalRate();
    const handleOnline = () => refreshGlobalRate();
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [refreshGlobalRate]);

  // Persist local cache & session
  useEffect(() => { localStorage.setItem(`${STORAGE_PREFIX}users`, JSON.stringify(usersState)); }, [usersState]);
  useEffect(() => { localStorage.setItem(`${STORAGE_PREFIX}groups`, JSON.stringify(groupsState)); }, [groupsState]);
  useEffect(() => { localStorage.setItem(`${STORAGE_PREFIX}tx`, JSON.stringify(txState)); }, [txState]);
  useEffect(() => { localStorage.setItem(`${STORAGE_PREFIX}personal`, JSON.stringify(personalState)); }, [personalState]);
  useEffect(() => { localStorage.setItem(`${STORAGE_PREFIX}contrib`, JSON.stringify(contribState)); }, [contribState]);
  useEffect(() => { localStorage.setItem(`${STORAGE_PREFIX}inv`, JSON.stringify(invState)); }, [invState]);
  useEffect(() => { localStorage.setItem(`${STORAGE_PREFIX}budgets`, JSON.stringify(budgetState)); }, [budgetState]);
  useEffect(() => {
    if (currentUserId) localStorage.setItem(`${STORAGE_PREFIX}session_user`, JSON.stringify(currentUserId));
    else localStorage.removeItem(`${STORAGE_PREFIX}session_user`);
  }, [currentUserId]);
  useEffect(() => {
    if (activeGroupIdState) localStorage.setItem(`${STORAGE_PREFIX}active_group`, JSON.stringify(activeGroupIdState));
    else localStorage.removeItem(`${STORAGE_PREFIX}active_group`);
  }, [activeGroupIdState]);
  useEffect(() => { localStorage.setItem(`${STORAGE_PREFIX}currency`, JSON.stringify(displayCurrency)); }, [displayCurrency]);
  useEffect(() => {
    localStorage.setItem(`${STORAGE_PREFIX}dark_mode`, JSON.stringify(darkMode));
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // ── Derived ────────────────────────────────────────────────────────────────
  const currentUser   = currentUserId ? (usersState.find(u => u.id === currentUserId) ?? null) : null;
  const isAuthenticated = !!currentUser;

  const userGroups = useMemo(
    () => (currentUser ? groupsState.filter(g => g.memberIds.includes(currentUser.id)) : []),
    [currentUser, groupsState]
  );

  const effectiveActiveGroupId = useMemo(() => {
    if (activeGroupIdState && userGroups.some(g => g.id === activeGroupIdState)) {
      return activeGroupIdState;
    }
    return userGroups[0]?.id ?? '';
  }, [activeGroupIdState, userGroups]);

  const activeGroup = useMemo(() => {
    const raw = groupsState.find(g => g.id === effectiveActiveGroupId) ?? null;
    return raw ? { ...raw, exchangeRate: globalExchangeRate.rate } : null;
  }, [groupsState, effectiveActiveGroupId, globalExchangeRate.rate]);

  const activeGroupMembers = activeGroup
    ? usersState.filter(u => activeGroup.memberIds.includes(u.id))
    : [];
  const isTreasurer = !!(currentUser && activeGroup && activeGroup.treasurerId === currentUser.id);
  const isGroupAdmin = isGroupAdminUser(currentUser, activeGroup);

  // Compute spent per budget dynamically (including reimbursed or kas_bersama expenses)
  const computedBudgets = useMemo(() => {
    return budgetState.map(b => {
      const grp = groupsState.find(g => g.id === b.groupId);
      const rate = globalExchangeRate.rate;
      const spent = txState
        .filter(
          t =>
            t.groupId === b.groupId &&
            t.category === b.category &&
            t.type === 'expense' &&
            (t.paymentSource !== 'talangan_pribadi' || t.isReimbursed)
        )
        .reduce((sum, t) => {
          const targetCur = grp?.currency ?? b.currency;
          return sum + convertCurrency(t.amount, t.currency, targetCur, rate);
        }, 0);
      return { ...b, spent };
    });
  }, [budgetState, txState, groupsState, globalExchangeRate.rate]);

  // ── Auth ───────────────────────────────────────────────────────────────────
  const login = useCallback(async (email: string, password: string): Promise<ActionResult> => {
    const res = await apiRequest<{ success: boolean; user?: User; message?: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (res.status > 0) {
      setBackendOnline(true);
      if (!res.ok || !res.data?.success || !res.data.user) {
        return { success: false, message: res.data?.message || 'Login gagal.' };
      }
      const loggedUser = res.data.user;
      const freshState = await apiRequest<BackendDbState>('/api/state');
      if (freshState.ok && freshState.data) {
        applyServerState(freshState.data);
      }
      setCurrentUserId(loggedUser.id);
      const sourceGroups = freshState.data?.groups ?? groupsState;
      const firstGroup = sourceGroups.find(g => g.memberIds.includes(loggedUser.id));
      if (firstGroup) {
        setActiveGroupIdState(firstGroup.id);
        setDisplayCurrency(firstGroup.currency);
      }
      return { success: true };
    }

    // Fallback offline local check
    const user = usersState.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) return { success: false, message: 'Email tidak ditemukan.' };
    if (user.passwordHash !== password) return { success: false, message: 'Password salah.' };
    setCurrentUserId(user.id);
    const firstGroup = groupsState.find(g => g.memberIds.includes(user.id));
    if (firstGroup) {
      setActiveGroupIdState(firstGroup.id);
      setDisplayCurrency(firstGroup.currency);
    }
    return { success: true };
  }, [usersState, groupsState, applyServerState]);

  const register = useCallback(async (data: RegisterInput): Promise<ActionResult> => {
    const res = await apiRequest<{
      success: boolean;
      user?: User;
      groupId?: string;
      message?: string;
      state?: BackendDbState;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...data, newGroupExchangeRate: globalExchangeRate.rate }),
    });

    if (res.status > 0) {
      setBackendOnline(true);
      if (!res.ok || !res.data?.success || !res.data.user) {
        return { success: false, message: res.data?.message || 'Pendaftaran akun gagal.' };
      }
      if (res.data.state) applyServerState(res.data.state);
      setCurrentUserId(res.data.user.id);
      if (res.data.groupId) {
        setActiveGroupIdState(res.data.groupId);
        const targetG = res.data.state?.groups.find(g => g.id === res.data?.groupId);
        if (targetG) setDisplayCurrency(targetG.currency);
      }
      return { success: true };
    }

    // Fallback offline local registration
    const cleanName = data.name.trim();
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanRoom = data.roomNumber.trim();
    if (!cleanName) return { success: false, message: 'Nama lengkap wajib diisi.' };
    if (!cleanEmail || !cleanEmail.includes('@')) return { success: false, message: 'Format email tidak valid.' };
    if (usersState.some(u => u.email.toLowerCase() === cleanEmail)) {
      return { success: false, message: 'Email sudah terdaftar. Silakan gunakan email lain atau masuk.' };
    }
    if (data.password.length < 4) return { success: false, message: 'Password minimal 4 karakter.' };
    if (!cleanRoom) return { success: false, message: 'Nomor kamar wajib diisi.' };

    const newUserId = `u${Date.now()}`;
    const newUser: User = {
      id: newUserId,
      name: cleanName,
      email: cleanEmail,
      passwordHash: data.password,
      role: usersState.length === 0 ? 'admin' : 'member',
      avatarColor: AVATAR_PALETTE[usersState.length % AVATAR_PALETTE.length],
      roomNumber: cleanRoom,
      joinDate: new Date().toISOString().slice(0, 10),
      phone: data.phone?.trim() || undefined,
    };

    const currentMonth = getCurrentMonthKey();

    if (data.groupMode === 'join') {
      const code = (data.inviteCode ?? '').trim().toUpperCase();
      if (!code) return { success: false, message: 'Masukkan kode undangan grup hostel.' };
      const targetGroup = groupsState.find(g => g.inviteCode.toUpperCase() === code);
      if (!targetGroup) return { success: false, message: `Kode undangan "${code}" tidak ditemukan.` };

      setUsersState(prev => [...prev, newUser]);
      setGroupsState(prev => prev.map(g => (g.id === targetGroup.id ? { ...g, memberIds: [...g.memberIds, newUserId] } : g)));
      setContribState(prev => [
        ...prev,
        {
          id: `c-${targetGroup.id}-${newUserId}-${currentMonth}`,
          userId: newUserId,
          groupId: targetGroup.id,
          month: currentMonth,
          amount: targetGroup.monthlyDue,
          currency: targetGroup.currency,
          paidAt: '',
          status: 'pending',
        },
      ]);
      setCurrentUserId(newUserId);
      setActiveGroupIdState(targetGroup.id);
      setDisplayCurrency(targetGroup.currency);
      return { success: true };
    }

    const groupName = (data.newGroupName ?? '').trim();
    if (!groupName) return { success: false, message: 'Nama grup hostel baru wajib diisi.' };
    const groupCurrency: Currency = data.newGroupCurrency ?? 'IDR';
    const monthlyDue = Number(data.newGroupMonthlyDue ?? 0);
    if (!Number.isFinite(monthlyDue) || monthlyDue <= 0) {
      return { success: false, message: 'Nominal iuran bulanan harus lebih dari 0.' };
    }
    let customCode = (data.newGroupInviteCode ?? '').trim().toUpperCase();
    if (!customCode) {
      do {
        customCode = generateInviteCode();
      } while (groupsState.some(g => g.inviteCode.toUpperCase() === customCode));
    } else if (groupsState.some(g => g.inviteCode.toUpperCase() === customCode)) {
      return { success: false, message: `Kode undangan "${customCode}" sudah dipakai grup lain.` };
    }

    const newGroupId = `g-${Date.now()}`;
    setUsersState(prev => [...prev, newUser]);
    setGroupsState(prev => [
      ...prev,
      {
        id: newGroupId,
        name: groupName,
        currency: groupCurrency,
        adminId: newUserId,
        treasurerId: newUserId,
        memberIds: [newUserId],
        monthlyDue,
        exchangeRate: globalExchangeRate.rate,
        inviteCode: customCode,
      },
    ]);
    setContribState(prev => [
      ...prev,
      {
        id: `c-${newGroupId}-${newUserId}-${currentMonth}`,
        userId: newUserId,
        groupId: newGroupId,
        month: currentMonth,
        amount: monthlyDue,
        currency: groupCurrency,
        paidAt: '',
        status: 'pending',
      },
    ]);
    setCurrentUserId(newUserId);
    setActiveGroupIdState(newGroupId);
    setDisplayCurrency(groupCurrency);
    return { success: true };
  }, [usersState, groupsState, globalExchangeRate.rate, applyServerState]);

  const logout = useCallback(() => {
    setCurrentUserId(null);
    setActiveGroupIdState('');
    localStorage.removeItem(`${STORAGE_PREFIX}session_user`);
    localStorage.removeItem(`${STORAGE_PREFIX}active_group`);
  }, []);

  const changePassword = useCallback(async (oldPassword: string, newPassword: string): Promise<ActionResult> => {
    if (!currentUser) return { success: false, message: 'Belum login.' };

    const res = await apiRequest<{ success: boolean; message?: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ userId: currentUser.id, oldPassword, newPassword }),
    });

    if (res.status > 0) {
      if (!res.ok || !res.data?.success) {
        return { success: false, message: res.data?.message || 'Gagal ubah password.' };
      }
      setUsersState(prev => prev.map(u => (u.id === currentUser.id ? { ...u, passwordHash: newPassword } : u)));
      return { success: true, message: res.data.message || 'Password berhasil diperbarui.' };
    }

    if (currentUser.passwordHash !== oldPassword) {
      return { success: false, message: 'Password lama tidak sesuai.' };
    }
    if (newPassword.trim().length < 4) {
      return { success: false, message: 'Password baru minimal 4 karakter.' };
    }
    setUsersState(prev => prev.map(u => (u.id === currentUser.id ? { ...u, passwordHash: newPassword } : u)));
    return { success: true, message: 'Password berhasil diperbarui.' };
  }, [currentUser]);

  const setActiveGroupId = useCallback((id: string) => {
    if (!currentUser) return;
    const target = groupsState.find(g => g.id === id);
    if (!target || !target.memberIds.includes(currentUser.id)) return;
    setActiveGroupIdState(id);
    setDisplayCurrency(target.currency);
  }, [currentUser, groupsState]);

  const createGroup = useCallback(async (data: CreateGroupInput): Promise<ActionResult> => {
    if (!currentUser) return { success: false, message: 'Belum login.' };

    const res = await apiRequest<{ success: boolean; groupId?: string; message?: string; state?: BackendDbState }>('/api/groups', {
      method: 'POST',
      body: JSON.stringify({ ...data, userId: currentUser.id, exchangeRate: globalExchangeRate.rate }),
    });

    if (res.status > 0) {
      if (!res.ok || !res.data?.success) {
        return { success: false, message: res.data?.message || 'Gagal membuat grup.' };
      }
      if (res.data.state) applyServerState(res.data.state);
      if (res.data.groupId) setActiveGroupIdState(res.data.groupId);
      setDisplayCurrency(data.currency);
      return { success: true, message: res.data.message };
    }

    const cleanName = data.name.trim();
    if (!cleanName) return { success: false, message: 'Nama grup wajib diisi.' };
    if (!Number.isFinite(data.monthlyDue) || data.monthlyDue <= 0) {
      return { success: false, message: 'Iuran bulanan harus lebih dari 0.' };
    }
    let code = (data.inviteCode ?? '').trim().toUpperCase();
    if (!code) {
      do {
        code = generateInviteCode();
      } while (groupsState.some(g => g.inviteCode.toUpperCase() === code));
    } else if (groupsState.some(g => g.inviteCode.toUpperCase() === code)) {
      return { success: false, message: `Kode undangan "${code}" sudah dipakai grup lain.` };
    }

    const newGroupId = `g-${Date.now()}`;
    setGroupsState(prev => [
      ...prev,
      {
        id: newGroupId,
        name: cleanName,
        currency: data.currency,
        adminId: currentUser.id,
        treasurerId: currentUser.id,
        memberIds: [currentUser.id],
        monthlyDue: data.monthlyDue,
        exchangeRate: globalExchangeRate.rate,
        inviteCode: code,
      },
    ]);
    const currentMonth = getCurrentMonthKey();
    setContribState(prev => [
      ...prev,
      {
        id: `c-${newGroupId}-${currentUser.id}-${currentMonth}`,
        userId: currentUser.id,
        groupId: newGroupId,
        month: currentMonth,
        amount: data.monthlyDue,
        currency: data.currency,
        paidAt: '',
        status: 'pending',
      },
    ]);
    setActiveGroupIdState(newGroupId);
    setDisplayCurrency(data.currency);
    return { success: true, message: `Grup "${cleanName}" berhasil dibuat (Kode: ${code}).` };
  }, [currentUser, groupsState, globalExchangeRate.rate, applyServerState]);

  const joinGroupByCode = useCallback(async (inviteCode: string): Promise<ActionResult> => {
    if (!currentUser) return { success: false, message: 'Belum login.' };

    const res = await apiRequest<{ success: boolean; groupId?: string; message?: string; state?: BackendDbState }>('/api/groups/join', {
      method: 'POST',
      body: JSON.stringify({ userId: currentUser.id, inviteCode }),
    });

    if (res.status > 0) {
      if (!res.ok || !res.data?.success) {
        return { success: false, message: res.data?.message || 'Gagal bergabung ke grup.' };
      }
      if (res.data.state) applyServerState(res.data.state);
      if (res.data.groupId) {
        setActiveGroupIdState(res.data.groupId);
        const g = res.data.state?.groups.find(x => x.id === res.data?.groupId);
        if (g) setDisplayCurrency(g.currency);
      }
      return { success: true, message: res.data.message };
    }

    const code = inviteCode.trim().toUpperCase();
    if (!code) return { success: false, message: 'Masukkan kode undangan grup.' };
    const target = groupsState.find(g => g.inviteCode.toUpperCase() === code);
    if (!target) return { success: false, message: `Kode undangan "${code}" tidak ditemukan.` };

    if (!target.memberIds.includes(currentUser.id)) {
      const currentMonth = getCurrentMonthKey();
      setGroupsState(prev => prev.map(g => (g.id === target.id ? { ...g, memberIds: [...g.memberIds, currentUser.id] } : g)));
      setContribState(prev => [
        ...prev,
        {
          id: `c-${target.id}-${currentUser.id}-${currentMonth}`,
          userId: currentUser.id,
          groupId: target.id,
          month: currentMonth,
          amount: target.monthlyDue,
          currency: target.currency,
          paidAt: '',
          status: 'pending',
        },
      ]);
    }
    setActiveGroupIdState(target.id);
    setDisplayCurrency(target.currency);
    return { success: true, message: `Berhasil bergabung ke grup "${target.name}".` };
  }, [currentUser, groupsState, applyServerState]);

  // ── Theme ──────────────────────────────────────────────────────────────────
  const toggleDarkMode = useCallback(() => {
    setDarkMode(d => !d);
  }, []);

  const deleteGroup = useCallback(async (groupId: string): Promise<ActionResult> => {
    if (!currentUser) return { success: false, message: 'Belum login.' };
    const target = groupsState.find(g => g.id === groupId);
    if (!target) return { success: false, message: 'Grup tidak ditemukan.' };
    if (!isGroupAdminUser(currentUser, target)) {
      return { success: false, message: 'Hanya Admin grup yang dapat menghapus grup ini.' };
    }

    const res = await apiRequest<{ success: boolean; message?: string; state?: BackendDbState }>(
      `/api/groups/${groupId}?callerUserId=${encodeURIComponent(currentUser.id)}`,
      {
        method: 'DELETE',
        body: JSON.stringify({ callerUserId: currentUser.id }),
      }
    );

    if (res.status > 0) {
      if (!res.ok || !res.data?.success) {
        return { success: false, message: res.data?.message || 'Gagal menghapus grup.' };
      }
      if (res.data.state) {
        applyServerState(res.data.state);
        const nextGroup = res.data.state.groups.find(g => g.memberIds.includes(currentUser.id));
        setActiveGroupIdState(nextGroup?.id ?? '');
        if (nextGroup) setDisplayCurrency(nextGroup.currency);
      }
      return { success: true, message: res.data.message || `Grup "${target.name}" berhasil dihapus.` };
    }

    // Fallback offline deletion
    const remainingGroups = groupsState.filter(g => g.id !== groupId);
    setGroupsState(remainingGroups);
    setTxState(prev => prev.filter(t => t.groupId !== groupId));
    setContribState(prev => prev.filter(c => c.groupId !== groupId));
    setInvState(prev => prev.filter(i => i.groupId !== groupId));
    setBudgetState(prev => prev.filter(b => b.groupId !== groupId));
    const nextGroup = remainingGroups.find(g => g.memberIds.includes(currentUser.id));
    setActiveGroupIdState(nextGroup?.id ?? '');
    if (nextGroup) setDisplayCurrency(nextGroup.currency);
    return { success: true, message: `Grup "${target.name}" berhasil dihapus.` };
  }, [currentUser, groupsState, applyServerState]);

  // ── Upload Invoice Image ───────────────────────────────────────────────────
  const uploadInvoiceImage = useCallback(async (dataUrl: string, filename = 'invoice.jpg'): Promise<string> => {
    const res = await apiRequest<{ success: boolean; url?: string }>('/api/uploads', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, filename }),
    });
    if (res.ok && res.data?.success && res.data.url) {
      return apiUrl(res.data.url);
    }
    return dataUrl;
  }, []);

  // ── Transactions & Talangan ────────────────────────────────────────────────
  const addTransaction = useCallback(async (tx: Omit<Transaction, 'id'>) => {
    const payload: Omit<Transaction, 'id'> = {
      ...tx,
      paymentSource: tx.paymentSource ?? 'kas_bersama',
      isReimbursed: tx.paymentSource === 'talangan_pribadi' ? false : true,
    };

    const res = await apiRequest<{ success: boolean; state?: BackendDbState }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify({ tx: payload }),
    });
    if (res.ok && res.data?.state) {
      applyServerState(res.data.state);
      return;
    }
    setTxState(prev => [...prev, { ...payload, id: `t${Date.now()}` }]);
  }, [applyServerState]);

  const reimburseTransaction = useCallback(async (txId: string): Promise<ActionResult> => {
    if (!currentUser) return { success: false, message: 'Belum login.' };
    const tx = txState.find(t => t.id === txId);
    if (!tx) return { success: false, message: 'Transaksi tidak ditemukan.' };
    const grp = groupsState.find(g => g.id === tx.groupId);
    if (!grp) return { success: false, message: 'Grup tidak ditemukan.' };
    if (!isGroupAdminUser(currentUser, grp) && grp.treasurerId !== currentUser.id) {
      return { success: false, message: 'Hanya admin atau bendahara aktif yang dapat melunasi talangan.' };
    }

    const res = await apiRequest<{ success: boolean; message?: string; state?: BackendDbState }>(
      `/api/transactions/${txId}/reimburse`,
      {
        method: 'POST',
        body: JSON.stringify({ callerUserId: currentUser.id }),
      }
    );
    if (res.status > 0) {
      if (!res.ok || !res.data?.success) {
        return { success: false, message: res.data?.message || 'Gagal melunasi talangan.' };
      }
      if (res.data.state) applyServerState(res.data.state);
      return { success: true, message: 'Talangan telah diganti dari Kas Bersama.' };
    }

    setTxState(prev =>
      prev.map(t => (t.id === txId ? { ...t, isReimbursed: true, reimbursedAt: new Date().toISOString() } : t))
    );
    return { success: true, message: 'Talangan telah diganti dari Kas Bersama.' };
  }, [currentUser, txState, groupsState, applyServerState]);

  const addPersonalTransaction = useCallback(async (tx: Omit<PersonalTransaction, 'id'>) => {
    if (!currentUser) return;
    const payload = { ...tx, userId: currentUser.id };
    const res = await apiRequest<{ success: boolean; state?: BackendDbState }>('/api/personal-transactions', {
      method: 'POST',
      body: JSON.stringify({ tx: payload }),
    });
    if (res.ok && res.data?.state) {
      applyServerState(res.data.state);
      return;
    }
    setPersonalState(prev => [...prev, { ...payload, id: `pt${Date.now()}` }]);
  }, [currentUser, applyServerState]);

  const payContribution = useCallback(async (userId: string, groupId: string, month: string): Promise<ActionResult> => {
    if (!currentUser) return { success: false, message: 'Belum login.' };
    const group = groupsState.find(g => g.id === groupId);
    if (!group) return { success: false, message: 'Grup tidak ditemukan.' };

    const isAdmin = isGroupAdminUser(currentUser, group);
    const isCurrentTreasurer = group.treasurerId === currentUser.id;
    if (userId !== currentUser.id && !isAdmin && !isCurrentTreasurer) {
      return { success: false, message: 'Anda hanya dapat membayar iuran untuk akun Anda sendiri.' };
    }

    const res = await apiRequest<{ success: boolean; message?: string; state?: BackendDbState }>('/api/contributions/pay', {
      method: 'POST',
      body: JSON.stringify({ callerUserId: currentUser.id, userId, groupId, month }),
    });
    if (res.status > 0) {
      if (!res.ok || !res.data?.success) {
        return { success: false, message: res.data?.message || 'Gagal membayar iuran.' };
      }
      if (res.data.state) applyServerState(res.data.state);
      return { success: true };
    }

    setContribState(prev => prev.map(c =>
      c.userId === userId && c.groupId === groupId && c.month === month
        ? { ...c, status: 'paid', paidAt: new Date().toISOString() }
        : c
    ));
    return { success: true };
  }, [currentUser, groupsState, applyServerState]);

  // ── Budget CRUD ────────────────────────────────────────────────────────────
  const addBudget = useCallback(async (data: { category: ExpenseCategory; limit: number; currency: Currency; month?: string }): Promise<ActionResult> => {
    if (!activeGroup) return { success: false, message: 'Grup aktif tidak ditemukan.' };
    if (!Number.isFinite(data.limit) || data.limit <= 0) {
      return { success: false, message: 'Limit anggaran harus lebih dari 0.' };
    }

    const rate = globalExchangeRate.rate;
    const normalizedLimit =
      data.currency === activeGroup.currency
        ? data.limit
        : activeGroup.currency === 'IDR'
        ? Math.round(convertCurrency(data.limit, data.currency, 'IDR', rate))
        : Math.round(convertCurrency(data.limit, data.currency, 'MYR', rate) * 100) / 100;

    const targetMonth = data.month ?? getCurrentMonthKey();
    const res = await apiRequest<{ success: boolean; state?: BackendDbState }>('/api/budgets', {
      method: 'POST',
      body: JSON.stringify({
        groupId: activeGroup.id,
        category: data.category,
        limit: normalizedLimit,
        currency: activeGroup.currency,
        month: targetMonth,
      }),
    });
    if (res.ok && res.data?.state) {
      applyServerState(res.data.state);
      return { success: true, message: 'Anggaran berhasil disimpan.' };
    }

    const existing = budgetState.find(
      b => b.groupId === activeGroup.id && b.category === data.category && b.month === targetMonth
    );
    if (existing) {
      setBudgetState(prev => prev.map(b => (b.id === existing.id ? { ...b, limit: normalizedLimit } : b)));
      return { success: true, message: 'Limit anggaran kategori diperbarui.' };
    }

    setBudgetState(prev => [
      ...prev,
      {
        id: `b-${Date.now()}`,
        groupId: activeGroup.id,
        category: data.category,
        limit: normalizedLimit,
        currency: activeGroup.currency,
        month: targetMonth,
        spent: 0,
      },
    ]);
    return { success: true, message: 'Anggaran baru berhasil ditambahkan.' };
  }, [activeGroup, budgetState, globalExchangeRate.rate, applyServerState]);

  const updateBudget = useCallback(async (id: string, limit: number): Promise<ActionResult> => {
    if (!Number.isFinite(limit) || limit <= 0) {
      return { success: false, message: 'Limit anggaran harus lebih dari 0.' };
    }
    const res = await apiRequest<{ success: boolean; state?: BackendDbState }>(`/api/budgets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ limit }),
    });
    if (res.ok && res.data?.state) {
      applyServerState(res.data.state);
      return { success: true, message: 'Anggaran berhasil diperbarui.' };
    }
    setBudgetState(prev => prev.map(b => (b.id === id ? { ...b, limit } : b)));
    return { success: true, message: 'Anggaran berhasil diperbarui.' };
  }, [applyServerState]);

  const deleteBudget = useCallback(async (id: string) => {
    const res = await apiRequest<{ success: boolean; state?: BackendDbState }>(`/api/budgets/${id}`, {
      method: 'DELETE',
    });
    if (res.ok && res.data?.state) {
      applyServerState(res.data.state);
      return;
    }
    setBudgetState(prev => prev.filter(b => b.id !== id));
  }, [applyServerState]);

  // ── Inventory CRUD & Restock ───────────────────────────────────────────────
  const addInventoryItem = useCallback(async (item: Omit<InventoryItem, 'id'>) => {
    const res = await apiRequest<{ success: boolean; state?: BackendDbState }>('/api/inventory', {
      method: 'POST',
      body: JSON.stringify({ item }),
    });
    if (res.ok && res.data?.state) {
      applyServerState(res.data.state);
      return;
    }
    setInvState(prev => [...prev, { ...item, id: `i${Date.now()}` }]);
  }, [applyServerState]);

  const updateInventoryItem = useCallback(async (id: string, updates: Partial<InventoryItem>) => {
    const res = await apiRequest<{ success: boolean; state?: BackendDbState }>(`/api/inventory/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ updates }),
    });
    if (res.ok && res.data?.state) {
      applyServerState(res.data.state);
      return;
    }
    setInvState(prev => prev.map(i => (i.id === id ? { ...i, ...updates } : i)));
  }, [applyServerState]);

  const deleteInventoryItem = useCallback(async (id: string) => {
    const res = await apiRequest<{ success: boolean; state?: BackendDbState }>(`/api/inventory/${id}`, {
      method: 'DELETE',
    });
    if (res.ok && res.data?.state) {
      applyServerState(res.data.state);
      return;
    }
    setInvState(prev => prev.filter(i => i.id !== id));
  }, [applyServerState]);

  const restockInventoryItem = useCallback(async (
    itemId: string,
    opts: {
      addQuantity: number;
      purchasePrice?: number;
      purchaseCurrency?: Currency;
      paymentSource?: PaymentSource;
      invoiceImageUrl?: string;
    }
  ): Promise<ActionResult> => {
    if (!currentUser || !activeGroup) return { success: false, message: 'Sesi atau grup tidak valid.' };
    const target = invState.find(i => i.id === itemId);
    if (!target) return { success: false, message: 'Barang inventaris tidak ditemukan.' };
    if (!Number.isFinite(opts.addQuantity) || opts.addQuantity <= 0) {
      return { success: false, message: 'Jumlah restock harus lebih dari 0.' };
    }

    const today = new Date().toISOString().slice(0, 10);
    const rate = globalExchangeRate.rate;
    const price = Number(opts.purchasePrice || 0);
    const priceCur = opts.purchaseCurrency ?? activeGroup.currency;

    let txPayload: Omit<Transaction, 'id'> | undefined;
    if (price > 0) {
      const normalizedAmount =
        priceCur === activeGroup.currency
          ? price
          : activeGroup.currency === 'IDR'
          ? Math.round(convertCurrency(price, priceCur, 'IDR', rate))
          : Math.round(convertCurrency(price, priceCur, 'MYR', rate) * 100) / 100;

      const source: PaymentSource = opts.paymentSource ?? 'kas_bersama';
      const mappedCategory: ExpenseCategory =
        target.category === 'kitchen'
          ? 'food'
          : target.category === 'cleaning'
          ? 'cleaning'
          : 'utilities';

      txPayload = {
        groupId: activeGroup.id,
        date: today,
        description: `Restock ${target.name} (+${opts.addQuantity} ${target.unit})`,
        amount: normalizedAmount,
        currency: activeGroup.currency,
        category: mappedCategory,
        type: 'expense',
        paidBy: currentUser.id,
        splitBetween: activeGroup.memberIds,
        paymentSource: source,
        isReimbursed: source === 'kas_bersama',
        invoiceImageUrl: opts.invoiceImageUrl,
      };
    }

    const res = await apiRequest<{ success: boolean; message?: string; state?: BackendDbState }>(
      `/api/inventory/${itemId}/restock`,
      {
        method: 'POST',
        body: JSON.stringify({
          userId: currentUser.id,
          addQuantity: opts.addQuantity,
          purchasePrice: price > 0 ? price : undefined,
          purchaseCurrency: price > 0 ? priceCur : undefined,
          invoiceImageUrl: opts.invoiceImageUrl,
          tx: txPayload,
        }),
      }
    );

    if (res.status > 0) {
      if (!res.ok || !res.data?.success) {
        return { success: false, message: res.data?.message || 'Gagal melakukan restock.' };
      }
      if (res.data.state) applyServerState(res.data.state);
      return { success: true, message: 'Stok berhasil di-restock!' };
    }

    // Fallback offline update
    setInvState(prev =>
      prev.map(i =>
        i.id === itemId
          ? {
              ...i,
              quantity: i.quantity + opts.addQuantity,
              lastChecked: today,
              lastRestockedAt: today,
              lastRestockedBy: currentUser.name,
              checkedBy: currentUser.id,
              ...(price > 0 ? { purchasePrice: price, purchaseCurrency: priceCur, purchaseDate: today } : {}),
              ...(opts.invoiceImageUrl ? { invoiceImageUrl: opts.invoiceImageUrl } : {}),
            }
          : i
      )
    );
    if (txPayload) {
      setTxState(prev => [...prev, { ...txPayload, id: `t${Date.now()}` }]);
    }
    return { success: true, message: 'Stok berhasil di-restock!' };
  }, [currentUser, activeGroup, invState, globalExchangeRate.rate, applyServerState]);

  // ── Treasurer Authorization ────────────────────────────────────────────────
  const setGroupTreasurer = useCallback(async (groupId: string, newTreasurerId: string): Promise<ActionResult> => {
    if (!currentUser) return { success: false, message: 'Belum login.' };
    const group = groupsState.find(g => g.id === groupId);
    if (!group) return { success: false, message: 'Grup tidak ditemukan.' };

    const isAdmin = isGroupAdminUser(currentUser, group);
    const isCurrentTreasurer = group.treasurerId === currentUser.id;

    if (!isAdmin && !isCurrentTreasurer) {
      return { success: false, message: 'Akses ditolak: hanya admin atau bendahara aktif yang dapat mengganti bendahara.' };
    }
    if (!group.memberIds.includes(newTreasurerId)) {
      return { success: false, message: 'Bendahara baru harus merupakan anggota terdaftar pada grup ini.' };
    }
    if (group.treasurerId === newTreasurerId) {
      return { success: false, message: 'Pengguna tersebut sudah menjadi bendahara aktif.' };
    }

    const res = await apiRequest<{ success: boolean; message?: string; state?: BackendDbState }>('/api/groups/treasurer', {
      method: 'POST',
      body: JSON.stringify({ callerUserId: currentUser.id, groupId, newTreasurerId }),
    });
    if (res.status > 0) {
      if (!res.ok || !res.data?.success) {
        return { success: false, message: res.data?.message || 'Gagal mengganti bendahara.' };
      }
      if (res.data.state) applyServerState(res.data.state);
      return { success: true };
    }

    setGroupsState(prev => prev.map(g => (g.id === groupId ? { ...g, treasurerId: newTreasurerId } : g)));
    return { success: true };
  }, [currentUser, groupsState, applyServerState]);

  const value: AppContextType = {
    backendOnline,
    isHydrating,
    currentUser, isAuthenticated,
    login, register, logout, changePassword,
    users: usersState,
    groups: groupsState,
    transactions: txState,
    personalTransactions: personalState,
    contributions: contribState,
    inventoryItems: invState,
    budgets: computedBudgets,
    activeGroup, setActiveGroupId, activeGroupMembers,
    createGroup, joinGroupByCode, deleteGroup,
    isTreasurer, isGroupAdmin,
    displayCurrency, setDisplayCurrency,
    globalExchangeRate, isLoadingRate, refreshGlobalRate,
    darkMode, toggleDarkMode,
    addTransaction, reimburseTransaction, addPersonalTransaction,
    payContribution,
    addBudget, updateBudget, deleteBudget,
    addInventoryItem, updateInventoryItem, deleteInventoryItem, restockInventoryItem,
    uploadInvoiceImage,
    setGroupTreasurer,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
