import { useMemo, useState, useRef, type ChangeEvent, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatDate, getInitials, convertCurrency } from '../utils/formatters';
import {
  INVENTORY_UNITS,
  UNIT_GROUPS,
  getUnitLabel,
  getStockAlertStatus,
} from '../utils/inventoryMeta';
import {
  compressImageToDataUrl,
  scanInvoiceImage,
  parseInvoiceText,
  type ParsedInvoiceCandidate,
} from '../utils/invoiceParser';
import {
  Plus,
  Minus,
  Package,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  Trash2,
  X,
  RefreshCw,
  Camera,
  Upload,
  Sparkles,
  Image as ImageIcon,
  Wallet,
  CreditCard,
  XCircle,
} from 'lucide-react';
import type {
  ItemCondition,
  ItemCategory,
  InventoryItem,
  Currency,
  PaymentSource,
  InventoryUnit,
} from '../types';

const conditionLabel: Record<ItemCondition, string> = {
  good: 'Baik',
  fair: 'Cukup',
  needs_repair: 'Perlu Perbaikan',
  broken: 'Rusak',
};
const conditionColor: Record<ItemCondition, string> = {
  good: '#10B981',
  fair: '#F59E0B',
  needs_repair: '#F97316',
  broken: '#EF4444',
};
const conditionIcon: Record<ItemCondition, React.ElementType> = {
  good: CheckCircle2,
  fair: AlertTriangle,
  needs_repair: Wrench,
  broken: AlertTriangle,
};
const catLabel: Record<ItemCategory, string> = {
  kitchen: 'Dapur',
  bathroom: 'Kamar Mandi',
  bedroom: 'Kamar Tidur',
  living_room: 'Ruang Tamu',
  electronics: 'Elektronik',
  cleaning: 'Kebersihan',
  other: 'Lainnya',
};

interface InvoiceScannerPanelProps {
  imageUrl: string;
  onImageReady: (url: string) => void;
  onApplyCandidate: (candidate: ParsedInvoiceCandidate, detectedDate?: string) => void;
}

function InvoiceScannerPanel({ imageUrl, onImageReady, onApplyCandidate }: InvoiceScannerPanelProps) {
  const { uploadInvoiceImage } = useApp();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanError, setScanError] = useState('');
  const [rawText, setRawText] = useState('');
  const [showRawText, setShowRawText] = useState(false);

  const parsed = useMemo(() => (rawText.trim() ? parseInvoiceText(rawText) : null), [rawText]);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    setScanning(true);
    setScanProgress(5);

    try {
      const compressed = await compressImageToDataUrl(file);
      const storedUrl = await uploadInvoiceImage(compressed, file.name);
      onImageReady(storedUrl);

      const text = await scanInvoiceImage(compressed, pct => setScanProgress(pct));
      setRawText(text);
      setShowRawText(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memindai invoice.';
      setScanError(msg);
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  };

  return (
    <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/30 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-indigo-800 dark:text-indigo-200 flex items-center gap-1.5">
            <Sparkles size={14} />
            Scan / Foto Invoice Otomatis
          </p>
          <p className="text-[11px] text-indigo-600/80 dark:text-indigo-300/80">
            Foto struk untuk isi otomatis nama, jumlah, satuan &amp; harga
          </p>
        </div>
      </div>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handleFile} className="hidden" />
      <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => cameraRef.current?.click()}
          disabled={scanning}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 disabled:opacity-60 text-white text-xs font-semibold transition"
        >
          <Camera size={14} />
          Foto Kamera
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={scanning}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white dark:bg-[#1E1D30] border border-indigo-200 dark:border-white/20 text-indigo-700 dark:text-indigo-200 text-xs font-semibold hover:bg-indigo-50 dark:hover:bg-white/5 transition"
        >
          <Upload size={14} />
          Unggah Invoice
        </button>
      </div>

      {scanning && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
            <span>Membaca teks struk (OCR)...</span>
            <span>{scanProgress}%</span>
          </div>
          <div className="h-1.5 bg-indigo-200 dark:bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-500 transition-all" style={{ width: `${scanProgress}%` }} />
          </div>
        </div>
      )}

      {scanError && (
        <p className="text-[11px] text-red-600 dark:text-red-300">{scanError}</p>
      )}

      {imageUrl && (
        <div className="flex items-center gap-3 p-2 rounded-xl bg-white dark:bg-[#12111F] border border-indigo-100 dark:border-white/10">
          <img src={imageUrl} alt="Preview Invoice" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-gray-800 dark:text-white truncate">Foto Invoice Terlampir</p>
            <button
              type="button"
              onClick={() => setShowRawText(v => !v)}
              className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {showRawText ? 'Sembunyikan teks hasil scan' : 'Tampilkan / edit teks scan'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onImageReady('');
              setRawText('');
            }}
            className="text-gray-400 hover:text-red-500 p-1"
            title="Hapus foto"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {(showRawText || !imageUrl) && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowRawText(v => !v)}
            className="text-[11px] font-medium text-indigo-600 dark:text-indigo-300 hover:underline"
          >
            {showRawText ? '▾ Tutup editor teks struk' : '▸ Atau tempel (paste) teks struk manual'}
          </button>
          {showRawText && (
            <textarea
              value={rawText}
              onChange={e => setRawText(e.target.value)}
              rows={3}
              placeholder={'Contoh:\n2 kg Beras Premium 32000\n3 botol Sabun Cuci 45000\nTotal Rp 77.000'}
              className="w-full border border-indigo-200 dark:border-white/15 bg-white dark:bg-[#12111F] text-gray-800 dark:text-white rounded-xl p-2.5 text-xs font-mono"
            />
          )}
        </div>
      )}

      {parsed && parsed.items.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
            Item terdeteksi dari struk (klik untuk isi otomatis):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {parsed.items.slice(0, 6).map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onApplyCandidate(item, parsed.detectedDate)}
                className="text-left px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1E1D30] border border-indigo-200 dark:border-indigo-500/40 hover:border-indigo-500 text-[11px] font-medium text-gray-800 dark:text-white transition shadow-2xs"
              >
                <span className="font-bold">{item.name}</span> · {item.quantity} {getUnitLabel(item.unit)}
                {item.price ? ` · ${formatCurrency(item.price, item.currency ?? 'IDR')}` : ''}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function UnitSelector({
  value,
  onChange,
}: {
  value: InventoryUnit;
  onChange: (u: InventoryUnit) => void;
}) {
  const isPreset = INVENTORY_UNITS.some(u => u.value === value);
  const [customMode, setCustomMode] = useState(!isPreset);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Satuan Unit</label>
        <button
          type="button"
          onClick={() => setCustomMode(m => !m)}
          className="text-[11px] text-indigo-500 hover:underline font-medium"
        >
          {customMode ? 'Pilih Daftar Unit' : 'Unit Custom'}
        </button>
      </div>
      {customMode ? (
        <input
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="Mis. jerigen, rim, ikat"
          required
          className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3 py-2.5 text-sm"
        />
      ) : (
        <select
          value={isPreset ? value : 'pcs'}
          onChange={e => onChange(e.target.value)}
          className="w-full border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3 py-2.5 text-sm"
        >
          {UNIT_GROUPS.map(grp => (
            <optgroup key={grp} label={grp}>
              {INVENTORY_UNITS.filter(u => u.group === grp).map(u => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
    </div>
  );
}

function AddItemModal({ onClose }: { onClose: () => void }) {
  const { activeGroup, currentUser, addInventoryItem, displayCurrency } = useApp();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('kitchen');
  const [quantity, setQuantity] = useState(1);
  const [minStock, setMinStock] = useState(1);
  const [unit, setUnit] = useState<InventoryUnit>('pcs');
  const [condition, setCondition] = useState<ItemCondition>('good');
  const [location, setLocation] = useState('Dapur');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchaseCurrency, setPurchaseCurrency] = useState<Currency>(activeGroup?.currency ?? displayCurrency);
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [invoiceImageUrl, setInvoiceImageUrl] = useState('');
  const [notes, setNotes] = useState('');

  const handleApplyCandidate = (c: ParsedInvoiceCandidate, detectedDate?: string) => {
    setName(c.name);
    setQuantity(c.quantity);
    setUnit(c.unit);
    if (c.price) {
      setPurchasePrice(String(c.price));
      if (c.currency) setPurchaseCurrency(c.currency);
    }
    if (detectedDate) setPurchaseDate(detectedDate);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !currentUser) return;
    const priceNum = parseFloat(purchasePrice) || 0;
    await addInventoryItem({
      groupId: activeGroup.id,
      name: name.trim(),
      category,
      quantity: Math.max(0, quantity),
      minStock: Math.max(0, minStock),
      unit: unit.trim() || 'pcs',
      condition,
      location: location.trim(),
      purchasePrice: priceNum > 0 ? priceNum : undefined,
      purchaseCurrency: priceNum > 0 ? purchaseCurrency : undefined,
      purchaseDate: priceNum > 0 ? purchaseDate : undefined,
      invoiceImageUrl: invoiceImageUrl || undefined,
      notes: notes.trim() || undefined,
      lastChecked: new Date().toISOString().slice(0, 10),
      checkedBy: currentUser.id,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#1E1D30] rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-white/10 sticky top-0 bg-white dark:bg-[#1E1D30] z-10">
          <h3 className="font-bold text-gray-800 dark:text-white">Tambah Item Inventaris</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <InvoiceScannerPanel
            imageUrl={invoiceImageUrl}
            onImageReady={setInvoiceImageUrl}
            onApplyCandidate={handleApplyCandidate}
          />

          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Nama Barang</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Contoh: Beras Premium / Gas LPG"
              required
              className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Kategori</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as ItemCategory)}
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3 py-2.5 text-sm"
              >
                {Object.entries(catLabel).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Kondisi</label>
              <select
                value={condition}
                onChange={e => setCondition(e.target.value as ItemCondition)}
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3 py-2.5 text-sm"
              >
                {Object.entries(conditionLabel).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Jumlah Stok</label>
              <input
                type="number"
                min={0}
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3 py-2.5 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Min. Restock</label>
              <input
                type="number"
                min={0}
                value={minStock}
                onChange={e => setMinStock(Number(e.target.value))}
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3 py-2.5 text-sm font-semibold"
              />
            </div>
            <UnitSelector value={unit} onChange={setUnit} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Lokasi</label>
              <input
                value={location}
                onChange={e => setLocation(e.target.value)}
                required
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Harga Beli ({purchaseCurrency})
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  step={purchaseCurrency === 'MYR' ? '0.01' : '100'}
                  value={purchasePrice}
                  onChange={e => setPurchasePrice(e.target.value)}
                  placeholder="Opsional"
                  className="flex-1 min-w-0 border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3 py-2.5 text-sm"
                />
                <select
                  value={purchaseCurrency}
                  onChange={e => setPurchaseCurrency(e.target.value as Currency)}
                  className="border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-2 py-2 text-xs font-semibold"
                >
                  <option value="IDR">IDR</option>
                  <option value="MYR">MYR</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Catatan</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2 text-sm resize-none"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-white/20 text-sm text-gray-600 dark:text-gray-300"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold"
            >
              Simpan Barang
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RestockModal({ item, onClose }: { item: InventoryItem; onClose: () => void }) {
  const { activeGroup, displayCurrency, restockInventoryItem, globalExchangeRate } = useApp();
  const [addQty, setAddQty] = useState(Math.max(1, (item.minStock ?? 1) - item.quantity + 1));
  const [purchasePrice, setPurchasePrice] = useState(item.purchasePrice ? String(item.purchasePrice) : '');
  const [purchaseCurrency, setPurchaseCurrency] = useState<Currency>(
    item.purchaseCurrency ?? activeGroup?.currency ?? displayCurrency
  );
  const [paymentSource, setPaymentSource] = useState<PaymentSource>('kas_bersama');
  const [invoiceImageUrl, setInvoiceImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const unitLabel = getUnitLabel(item.unit);
  const numericPrice = parseFloat(purchasePrice) || 0;
  const otherCur: Currency = purchaseCurrency === 'IDR' ? 'MYR' : 'IDR';
  const convertedPrice = convertCurrency(numericPrice, purchaseCurrency, otherCur, globalExchangeRate.rate);

  const handleApplyCandidate = (c: ParsedInvoiceCandidate) => {
    if (c.quantity > 0) setAddQty(c.quantity);
    if (c.price) {
      setPurchasePrice(String(c.price));
      if (c.currency) setPurchaseCurrency(c.currency);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    await restockInventoryItem(item.id, {
      addQuantity: Math.max(1, addQty),
      purchasePrice: numericPrice > 0 ? numericPrice : undefined,
      purchaseCurrency,
      paymentSource,
      invoiceImageUrl: invoiceImageUrl || undefined,
    });
    setSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#1E1D30] rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-white/10 sticky top-0 bg-white dark:bg-[#1E1D30] z-10">
          <div>
            <h3 className="font-bold text-gray-800 dark:text-white">Restock: {item.name}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Stok saat ini: {item.quantity} {unitLabel} · Min. {item.minStock ?? 1} {unitLabel}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <InvoiceScannerPanel
            imageUrl={invoiceImageUrl}
            onImageReady={setInvoiceImageUrl}
            onApplyCandidate={handleApplyCandidate}
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Jumlah Tambahan ({unitLabel})
              </label>
              <input
                type="number"
                min={1}
                value={addQty}
                onChange={e => setAddQty(Number(e.target.value))}
                required
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2.5 text-sm font-bold"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                  Biaya Belanja
                </label>
                <div className="flex bg-gray-100 dark:bg-white/10 rounded-md p-0.5 text-[10px] font-bold">
                  {(['IDR', 'MYR'] as const).map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPurchaseCurrency(c)}
                      className={`px-2 py-0.5 rounded ${
                        purchaseCurrency === c ? 'bg-indigo-500 text-white' : 'text-gray-500'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min={0}
                step={purchaseCurrency === 'MYR' ? '0.01' : '100'}
                value={purchasePrice}
                onChange={e => setPurchasePrice(e.target.value)}
                placeholder="0 (opsional)"
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2.5 text-sm font-bold"
              />
            </div>
          </div>

          {numericPrice > 0 && (
            <>
              <p className="text-xs text-indigo-600 dark:text-indigo-400">
                Setara {formatCurrency(convertedPrice, otherCur)} · Otomatis tercatat ke keuangan
              </p>

              {/* Sistem Talangan vs Kas Bersama */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                  Sumber Dana Pembelian
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentSource('kas_bersama')}
                    className={`p-3 rounded-xl border text-left transition ${
                      paymentSource === 'kas_bersama'
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200'
                        : 'border-gray-200 dark:border-white/15 text-gray-600 dark:text-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Wallet size={14} />
                      Uang Kas Bersama
                    </div>
                    <p className="text-[11px] opacity-75 mt-0.5">Catat pengeluaran kas</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentSource('talangan_pribadi')}
                    className={`p-3 rounded-xl border text-left transition ${
                      paymentSource === 'talangan_pribadi'
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200'
                        : 'border-gray-200 dark:border-white/15 text-gray-600 dark:text-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <CreditCard size={14} />
                      Talangan Pribadi
                    </div>
                    <p className="text-[11px] opacity-75 mt-0.5">Sistem talang (ganti nanti)</p>
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-white/20 text-sm text-gray-600 dark:text-gray-300"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
            >
              <RefreshCw size={15} />
              {submitting ? 'Menyimpan...' : `Restock (+${addQty} ${unitLabel})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function InventoryScreen() {
  const {
    inventoryItems,
    activeGroup,
    users,
    deleteInventoryItem,
    updateInventoryItem,
    displayCurrency,
    globalExchangeRate,
  } = useApp();

  const [showAdd, setShowAdd] = useState(false);
  const [restockTarget, setRestockTarget] = useState<InventoryItem | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<ItemCategory | 'all' | 'restock'>('all');

  const groupItems = useMemo(
    () => inventoryItems.filter(i => i.groupId === activeGroup?.id),
    [inventoryItems, activeGroup]
  );

  const restockAlerts = useMemo(
    () => groupItems.filter(i => getStockAlertStatus(i.quantity, i.minStock ?? 1) !== 'aman'),
    [groupItems]
  );
  const outOfStockCount = useMemo(
    () => groupItems.filter(i => getStockAlertStatus(i.quantity, i.minStock ?? 1) === 'habis').length,
    [groupItems]
  );
  const lowStockCount = restockAlerts.length - outOfStockCount;
  const safeCount = groupItems.length - restockAlerts.length;

  const items = useMemo(() => {
    if (filterCat === 'all') return groupItems;
    if (filterCat === 'restock') return restockAlerts;
    return groupItems.filter(i => i.category === filterCat);
  }, [groupItems, restockAlerts, filterCat]);

  const needsRepair = groupItems.filter(i => i.condition === 'needs_repair' || i.condition === 'broken');

  const handleAdjustQuantity = (item: InventoryItem, delta: number) => {
    const nextQty = Math.max(0, item.quantity + delta);
    updateInventoryItem(item.id, {
      quantity: nextQty,
      lastChecked: new Date().toISOString().slice(0, 10),
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-white">Inventaris &amp; Stok Hostel</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {activeGroup?.name} · Sistem satuan unit terstruktur, batas minimum restock &amp; scan invoice
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition shadow"
        >
          <Plus size={16} /> Tambah Item / Scan Invoice
        </button>
      </div>

      {/* Stock Alert Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card flex items-center gap-3 py-3">
          <CheckCircle2 size={20} className="text-emerald-500" />
          <div>
            <p className="text-xs text-gray-500">Stok Aman</p>
            <p className="text-xl font-bold text-gray-800 dark:text-white">{safeCount}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 py-3">
          <AlertTriangle size={20} className="text-amber-500" />
          <div>
            <p className="text-xs text-gray-500">Menipis (≤ Min)</p>
            <p className="text-xl font-bold text-amber-500">{lowStockCount}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 py-3">
          <XCircle size={20} className="text-red-500" />
          <div>
            <p className="text-xs text-gray-500">Stok Habis (0)</p>
            <p className="text-xl font-bold text-red-500">{outOfStockCount}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 py-3">
          <Wrench size={20} className="text-orange-500" />
          <div>
            <p className="text-xs text-gray-500">Perlu Perbaikan</p>
            <p className="text-xl font-bold text-gray-800 dark:text-white">{needsRepair.length}</p>
          </div>
        </div>
      </div>

      {/* Restock & Repair Warning Banner */}
      {(restockAlerts.length > 0 || needsRepair.length > 0) && (
        <div className="bg-orange-50 dark:bg-orange-500/10 border border-orange-200 dark:border-orange-500/30 rounded-2xl p-4 space-y-2">
          <h4 className="text-sm font-semibold text-orange-700 dark:text-orange-400 flex items-center gap-2">
            <AlertTriangle size={16} />
            Peringatan Stok &amp; Kondisi ({restockAlerts.length} perlu restock, {needsRepair.length} perlu perbaikan)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {restockAlerts.map(i => (
              <p key={i.id} className="text-xs text-orange-700 dark:text-orange-300">
                • <strong>{i.name}</strong>: sisa {i.quantity} {getUnitLabel(i.unit)} (min. {i.minStock ?? 1}{' '}
                {getUnitLabel(i.unit)})
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setFilterCat('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            filterCat === 'all'
              ? 'bg-indigo-500 text-white'
              : 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300'
          }`}
        >
          Semua ({groupItems.length})
        </button>
        <button
          onClick={() => setFilterCat('restock')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            filterCat === 'restock'
              ? 'bg-red-500 text-white'
              : 'bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-300'
          }`}
        >
          Perlu Restock ({restockAlerts.length})
        </button>
        {Object.entries(catLabel).map(([k, v]) => (
          <button
            key={k}
            onClick={() => setFilterCat(k as ItemCategory)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filterCat === k
                ? 'bg-indigo-500 text-white'
                : 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map(item => {
          const CondIcon = conditionIcon[item.condition];
          const checker = users.find(u => u.id === item.checkedBy);
          const minVal = item.minStock ?? 1;
          const stockStatus = getStockAlertStatus(item.quantity, minVal);
          const unitShort = getUnitLabel(item.unit);

          const statusBadge =
            stockStatus === 'habis'
              ? { label: 'Habis', cls: 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300' }
              : stockStatus === 'perlu_restock'
              ? { label: 'Perlu Restock', cls: 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300' }
              : { label: 'Aman', cls: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300' };

          return (
            <div key={item.id} className="card relative flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Package size={18} className="text-indigo-500 flex-shrink-0" />
                    <span className="font-semibold text-gray-800 dark:text-white text-sm truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className={`badge ${statusBadge.cls}`}>{statusBadge.label}</span>
                    <button
                      onClick={() => deleteInventoryItem(item.id)}
                      className="p-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                      title="Hapus item"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-gray-500 dark:text-gray-400">
                  <div className="flex justify-between items-center">
                    <span>Stok Saat Ini</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAdjustQuantity(item, -1)}
                        className="w-6 h-6 rounded-md bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 flex items-center justify-center text-gray-700 dark:text-white"
                        title="Kurangi stok"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="text-gray-800 dark:text-white font-bold min-w-[60px] text-center">
                        {item.quantity} {unitShort}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjustQuantity(item, 1)}
                        className="w-6 h-6 rounded-md bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 flex items-center justify-center text-gray-700 dark:text-white"
                        title="Tambah stok"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-between">
                    <span>Batas Min. Restock</span>
                    <span className="text-gray-700 dark:text-gray-200 font-semibold">
                      {minVal} {unitShort}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span>Kategori · Lokasi</span>
                    <span className="text-gray-700 dark:text-gray-200 font-medium">
                      {catLabel[item.category]} · {item.location}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span>Kondisi</span>
                    <span className="flex items-center gap-1 font-semibold" style={{ color: conditionColor[item.condition] }}>
                      <CondIcon size={12} />
                      {conditionLabel[item.condition]}
                    </span>
                  </div>

                  {item.purchasePrice && (
                    <div className="flex justify-between">
                      <span>Harga Terakhir</span>
                      <span className="text-gray-700 dark:text-gray-200 font-medium">
                        {formatCurrency(
                          convertCurrency(
                            item.purchasePrice,
                            item.purchaseCurrency ?? 'IDR',
                            displayCurrency,
                            globalExchangeRate.rate
                          ),
                          displayCurrency
                        )}
                      </span>
                    </div>
                  )}

                  {item.notes && (
                    <div className="mt-2 p-2 bg-orange-50 dark:bg-orange-500/10 rounded-lg text-orange-600 dark:text-orange-300">
                      📝 {item.notes}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2.5 border-t border-gray-100 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                <div className="text-[11px] text-gray-400 flex items-center gap-1.5 truncate">
                  {checker && (
                    <span
                      className="inline-flex w-4 h-4 rounded items-center justify-center text-white text-[9px] font-bold flex-shrink-0"
                      style={{ background: checker.avatarColor }}
                    >
                      {getInitials(checker.name)}
                    </span>
                  )}
                  <span className="truncate">{formatDate(item.lastRestockedAt || item.lastChecked)}</span>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {item.invoiceImageUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewInvoice(item.invoiceImageUrl!)}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/15 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-medium flex items-center gap-1"
                    >
                      <ImageIcon size={12} />
                      Invoice
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRestockTarget(item)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <RefreshCw size={12} />
                    Restock
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {items.length === 0 && (
          <p className="text-gray-400 text-sm col-span-3 text-center py-8">Tidak ada item pada filter ini.</p>
        )}
      </div>

      {showAdd && <AddItemModal onClose={() => setShowAdd(false)} />}
      {restockTarget && <RestockModal item={restockTarget} onClose={() => setRestockTarget(null)} />}

      {previewInvoice && (
        <div
          className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewInvoice(null)}
        >
          <div className="relative max-w-lg w-full bg-white dark:bg-[#1E1D30] rounded-2xl p-3" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewInvoice(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
            >
              <X size={16} />
            </button>
            <img src={previewInvoice} alt="Foto Invoice" className="w-full max-h-[75vh] object-contain rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
}
