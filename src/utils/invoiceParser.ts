import type { Currency, InventoryUnit } from '../types';

export interface ParsedInvoiceCandidate {
  name: string;
  quantity: number;
  unit: InventoryUnit;
  price?: number;
  currency?: Currency;
}

export interface ParsedInvoiceResult {
  rawText: string;
  items: ParsedInvoiceCandidate[];
  detectedDate?: string;
  detectedTotal?: number;
  detectedCurrency?: Currency;
}

/**
 * Compress an uploaded or camera-captured invoice image to JPEG data URL
 * so upload and preview stay fast while keeping receipt text legible.
 */
export async function compressImageToDataUrl(file: File, maxDim = 1200, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar tidak valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Lazy-load tesseract.js OCR worker in browser to read invoice text from image.
 */
export async function scanInvoiceImage(
  imageSource: File | string,
  onProgress?: (pct: number) => void
): Promise<string> {
  const Tesseract = await import('tesseract.js');
  const result = await Tesseract.recognize(imageSource, 'eng+ind', {
    logger: (m: { status?: string; progress?: number }) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number' && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });
  return result?.data?.text ?? '';
}

const UNIT_SYNONYMS: Array<[RegExp, InventoryUnit]> = [
  [/\b(pcs|pc|buah|biji|bh)\b/i, 'pcs'],
  [/\b(unit|alat)\b/i, 'unit'],
  [/\b(set|paket)\b/i, 'set'],
  [/\b(pack|pak|bungkus|bks|sak)\b/i, 'pack'],
  [/\b(box|dus|kardus|karton)\b/i, 'box'],
  [/\b(roll|gulung|rol)\b/i, 'roll'],
  [/\b(botol|btl)\b/i, 'botol'],
  [/\b(galon|gln)\b/i, 'galon'],
  [/\b(tabung|tbg)\b/i, 'tabung'],
  [/\b(kg|kilogram|kilo)\b/i, 'kg'],
  [/\b(gram|gr|g)\b/i, 'gram'],
  [/\b(liter|ltr|l)\b/i, 'liter'],
  [/\b(ml|mililiter)\b/i, 'ml'],
];

function detectUnitFromText(text: string): InventoryUnit {
  for (const [regex, unit] of UNIT_SYNONYMS) {
    if (regex.test(text)) return unit;
  }
  return 'pcs';
}

function parsePriceToken(raw: string, currency: Currency): number | undefined {
  if (currency === 'MYR') {
    const cleaned = raw.replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const val = parseFloat(cleaned);
    return Number.isFinite(val) && val > 0 ? Math.round(val * 100) / 100 : undefined;
  }
  const digits = raw.replace(/[^0-9]/g, '');
  const val = parseInt(digits, 10);
  return Number.isFinite(val) && val > 0 ? val : undefined;
}

export function parseInvoiceText(rawText: string): ParsedInvoiceResult {
  const lines = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  // Detect overall currency
  const hasMyr = /\b(RM|MYR)\b/i.test(rawText);
  const hasIdr = /\b(RP|IDR)\b/i.test(rawText);
  const detectedCurrency: Currency | undefined = hasMyr && !hasIdr ? 'MYR' : hasIdr ? 'IDR' : undefined;

  // Detect date
  let detectedDate: string | undefined;
  const isoMatch = rawText.match(/\b(20\d{2}[-/]\d{1,2}[-/]\d{1,2})\b/);
  const dmyMatch = rawText.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/);
  if (isoMatch) {
    detectedDate = isoMatch[1].replace(/\//g, '-');
  } else if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    detectedDate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  let detectedTotal: number | undefined;
  const items: ParsedInvoiceCandidate[] = [];

  for (const line of lines) {
    // Check total line
    if (/\b(total|grand total|jumlah|bayar|subtotal)\b/i.test(line)) {
      const priceMatch = line.match(/(?:RM|MYR|Rp\.?|IDR)?\s*([0-9][0-9.,]*)/i);
      if (priceMatch) {
        const lineCur: Currency = /\b(RM|MYR)\b/i.test(line) ? 'MYR' : detectedCurrency ?? 'IDR';
        const val = parsePriceToken(priceMatch[1], lineCur);
        if (val && (!detectedTotal || val > detectedTotal)) {
          detectedTotal = val;
        }
      }
      continue;
    }

    // Skip noise/header lines
    if (/^(nota|invoice|struk|terima kasih|thank you|kasir|cashier|tanggal|date|telp|jl\.)/i.test(line)) {
      continue;
    }

    // Extract currency & trailing price
    const lineCur: Currency = /\b(RM|MYR)\b/i.test(line)
      ? 'MYR'
      : /\b(Rp|IDR)\b/i.test(line)
      ? 'IDR'
      : detectedCurrency ?? 'IDR';

    let working = line;
    let linePrice: number | undefined;
    const trailingPriceMatch = working.match(/(?:RM|MYR|Rp\.?|IDR)?\s*([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]+(?:\.[0-9]{1,2})?)\s*$/i);
    if (trailingPriceMatch) {
      const parsedP = parsePriceToken(trailingPriceMatch[1], lineCur);
      if (parsedP && (lineCur === 'MYR' || parsedP >= 500)) {
        linePrice = parsedP;
        working = working.slice(0, trailingPriceMatch.index).trim();
      }
    }

    // Extract quantity + unit pattern: "2 kg Beras", "Beras 2kg", "3 x Galon", "Sabun 2 botol"
    let qty = 1;
    let unit: InventoryUnit = detectUnitFromText(working);

    const qtyUnitLead = working.match(/^(\d+(?:[.,]\d+)?)\s*(?:x\s*)?([a-zA-Z]+)?\s+(.+)$/i);
    const qtyUnitMid = working.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)?$/i);

    let name = working;
    if (qtyUnitLead) {
      qty = Math.max(1, Math.round(parseFloat(qtyUnitLead[1].replace(',', '.'))));
      if (qtyUnitLead[2]) {
        const matchedU = detectUnitFromText(qtyUnitLead[2]);
        if (matchedU !== 'pcs' || /^(pcs|pc|buah)$/i.test(qtyUnitLead[2])) {
          unit = matchedU;
          name = qtyUnitLead[3];
        } else {
          name = `${qtyUnitLead[2]} ${qtyUnitLead[3]}`;
        }
      } else {
        name = qtyUnitLead[3];
      }
    } else if (qtyUnitMid) {
      const candidateQty = parseFloat(qtyUnitMid[2].replace(',', '.'));
      if (candidateQty > 0 && candidateQty < 1000) {
        qty = Math.round(candidateQty);
        name = qtyUnitMid[1];
        if (qtyUnitMid[3]) {
          unit = detectUnitFromText(qtyUnitMid[3]);
        }
      }
    }

    name = name.replace(/[-–:]+$/, '').trim();
    if (name.length >= 2 && /[a-zA-Z]/.test(name)) {
      items.push({
        name,
        quantity: qty,
        unit,
        price: linePrice,
        currency: lineCur,
      });
    }
  }

  return {
    rawText,
    items,
    detectedDate,
    detectedTotal,
    detectedCurrency,
  };
}
