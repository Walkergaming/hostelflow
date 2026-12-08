import type { InventoryUnit } from '../types';

export interface UnitOption {
  value: InventoryUnit;
  label: string;
  short: string;
  group: 'Satuan Hitung' | 'Kemasan & Wadah' | 'Berat' | 'Volume';
}

export const INVENTORY_UNITS: UnitOption[] = [
  { value: 'pcs',    label: 'Pcs / Buah',      short: 'pcs',    group: 'Satuan Hitung' },
  { value: 'unit',   label: 'Unit / Alat',     short: 'unit',   group: 'Satuan Hitung' },
  { value: 'set',    label: 'Set / Paket',     short: 'set',    group: 'Satuan Hitung' },
  { value: 'pack',   label: 'Pack / Bungkus',  short: 'pack',   group: 'Kemasan & Wadah' },
  { value: 'box',    label: 'Box / Dus',       short: 'box',    group: 'Kemasan & Wadah' },
  { value: 'roll',   label: 'Roll / Gulung',   short: 'roll',   group: 'Kemasan & Wadah' },
  { value: 'botol',  label: 'Botol',           short: 'botol',  group: 'Kemasan & Wadah' },
  { value: 'galon',  label: 'Galon',           short: 'galon',  group: 'Kemasan & Wadah' },
  { value: 'tabung', label: 'Tabung',          short: 'tabung', group: 'Kemasan & Wadah' },
  { value: 'kg',     label: 'Kilogram (kg)',   short: 'kg',     group: 'Berat' },
  { value: 'gram',   label: 'Gram (g)',        short: 'g',      group: 'Berat' },
  { value: 'liter',  label: 'Liter (L)',       short: 'L',      group: 'Volume' },
  { value: 'ml',     label: 'Mililiter (ml)',  short: 'ml',     group: 'Volume' },
];

export const UNIT_GROUPS = ['Satuan Hitung', 'Kemasan & Wadah', 'Berat', 'Volume'] as const;

export function getUnitLabel(unit: string): string {
  const found = INVENTORY_UNITS.find(u => u.value.toLowerCase() === unit.toLowerCase());
  return found ? found.short : unit;
}

export type StockAlertStatus = 'habis' | 'perlu_restock' | 'aman';

export function getStockAlertStatus(quantity: number, minStock: number): StockAlertStatus {
  if (quantity <= 0) return 'habis';
  if (quantity <= minStock) return 'perlu_restock';
  return 'aman';
}
