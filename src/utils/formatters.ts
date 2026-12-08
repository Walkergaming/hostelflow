import type { Currency, ExpenseCategory } from '../types';

export function formatCurrency(amount: number, currency: Currency): string {
  if (currency === 'IDR') {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount);
  }
  return new Intl.NumberFormat('ms-MY', { style: 'currency', currency: 'MYR', minimumFractionDigits: 2 }).format(amount);
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function convertCurrency(amount: number, from: Currency, to: Currency, rate: number): number {
  if (from === to) return amount;
  if (from === 'MYR' && to === 'IDR') return amount * rate;
  return amount / rate;
}

export function getInitials(name: string): string {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

export const categoryLabel: Record<ExpenseCategory, string> = {
  food: 'Makanan', utilities: 'Utilitas', transport: 'Transport',
  internet: 'Internet', cleaning: 'Kebersihan', entertainment: 'Hiburan',
  health: 'Kesehatan', other: 'Lainnya',
};

export const categoryColor: Record<ExpenseCategory, string> = {
  food: '#6C63FF', utilities: '#FF6B6B', transport: '#4ECDC4',
  internet: '#FFE66D', cleaning: '#A8E6CF', entertainment: '#FF8B94',
  health: '#85C1E9', other: '#D7BDE2',
};

export function monthLabel(month: string): string {
  const [y, m] = month.split('-');
  const d = new Date(Number(y), Number(m) - 1);
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}
