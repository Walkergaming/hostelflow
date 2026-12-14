// ─── Core Entities ───────────────────────────────────────────────────────────

export type UserRole = 'admin' | 'member';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  avatarColor: string;
  roomNumber: string;
  joinDate: string;
  phone?: string;
}

export type Currency = 'MYR' | 'IDR';

export interface Group {
  id: string;
  name: string;
  currency: Currency;
  adminId?: string;
  treasurerId: string;
  memberIds: string[];
  monthlyDue: number;
  exchangeRate: number; // 1 MYR = ? IDR
  inviteCode: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  roomNumber: string;
  phone?: string;
  groupMode: 'join' | 'create';
  inviteCode?: string;
  newGroupName?: string;
  newGroupCurrency?: Currency;
  newGroupMonthlyDue?: number;
  newGroupExchangeRate?: number;
  newGroupInviteCode?: string;
}

export interface CreateGroupInput {
  name: string;
  currency: Currency;
  monthlyDue: number;
  exchangeRate?: number;
  inviteCode?: string;
}

export type TransactionType = 'expense' | 'income' | 'transfer';
export type PaymentSource = 'kas_bersama' | 'talangan_pribadi';
export type ExpenseCategory =
  | 'food' | 'utilities' | 'transport' | 'internet'
  | 'cleaning' | 'entertainment' | 'health' | 'other';

export interface Transaction {
  id: string;
  groupId: string;
  date: string;
  description: string;
  amount: number;
  currency: Currency;
  category: ExpenseCategory;
  type: TransactionType;
  paidBy: string;        // userId
  splitBetween?: string[]; // userIds
  receiptUrl?: string;
  paymentSource?: PaymentSource;
  isReimbursed?: boolean;
  reimbursedAt?: string;
  invoiceImageUrl?: string;
}

export interface PersonalTransaction {
  id: string;
  userId: string;
  date: string;
  description: string;
  amount: number;
  currency: Currency;
  category: ExpenseCategory;
  type: TransactionType;
}

export interface Contribution {
  id: string;
  userId: string;
  groupId: string;
  month: string; // "YYYY-MM"
  amount: number;
  currency: Currency;
  paidAt: string;
  status: 'paid' | 'pending' | 'overdue';
}

// ─── Inventory ────────────────────────────────────────────────────────────────

export type ItemCondition = 'good' | 'fair' | 'needs_repair' | 'broken';
export type ItemCategory = 'kitchen' | 'bathroom' | 'bedroom' | 'living_room' | 'electronics' | 'cleaning' | 'other';
export type InventoryUnit =
  | 'pcs' | 'unit' | 'set' | 'pack' | 'box' | 'roll'
  | 'botol' | 'galon' | 'tabung' | 'kg' | 'gram' | 'liter' | 'ml'
  | (string & {});

export interface InventoryItem {
  id: string;
  groupId: string;
  name: string;
  category: ItemCategory;
  quantity: number;
  minStock: number;
  unit: InventoryUnit;
  condition: ItemCondition;
  purchaseDate?: string;
  purchasePrice?: number;
  purchaseCurrency?: Currency;
  location: string;
  lastChecked: string;
  checkedBy: string; // userId
  lastRestockedAt?: string;
  lastRestockedBy?: string;
  invoiceImageUrl?: string;
  notes?: string;
}

// ─── Budget ───────────────────────────────────────────────────────────────────

export interface Budget {
  id: string;
  groupId: string;
  category: ExpenseCategory;
  limit: number;
  currency: Currency;
  month: string; // "YYYY-MM"
  spent: number;
}

// ─── Auth result ──────────────────────────────────────────────────────────────

export interface ActionResult {
  success: boolean;
  message?: string;
}
