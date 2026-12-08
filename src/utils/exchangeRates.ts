export interface GlobalExchangeRate {
  rate: number; // 1 MYR = X IDR
  lastUpdated: string;
  isLive: boolean;
  source: 'live' | 'cache' | 'fallback';
}

export const FALLBACK_MYR_TO_IDR = 3545;
const RATE_CACHE_KEY = 'hostelflow_v3_global_rate';

export function loadCachedGlobalRate(): GlobalExchangeRate {
  try {
    const raw = localStorage.getItem(RATE_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.rate === 'number' && parsed.rate > 0) {
        return {
          rate: parsed.rate,
          lastUpdated: parsed.lastUpdated || new Date().toISOString(),
          isLive: Boolean(parsed.isLive),
          source: 'cache',
        };
      }
    }
  } catch {
    // Ignore storage error
  }

  return {
    rate: FALLBACK_MYR_TO_IDR,
    lastUpdated: new Date().toISOString(),
    isLive: false,
    source: 'fallback',
  };
}

export async function fetchGlobalExchangeRate(): Promise<GlobalExchangeRate> {
  // Primary: open.er-api.com (CORS-friendly, free global rates)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://open.er-api.com/v6/latest/MYR', {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      if (data?.rates && typeof data.rates.IDR === 'number' && data.rates.IDR > 0) {
        const rate = Math.round(data.rates.IDR * 100) / 100;
        const result: GlobalExchangeRate = {
          rate,
          lastUpdated: new Date().toISOString(),
          isLive: true,
          source: 'live',
        };
        localStorage.setItem(RATE_CACHE_KEY, JSON.stringify(result));
        return result;
      }
    }
  } catch {
    // Fall through to backup API
  }

  // Backup: api.exchangerate-api.com
  try {
    const controller2 = new AbortController();
    const timer2 = setTimeout(() => controller2.abort(), 5000);
    const res2 = await fetch('https://api.exchangerate-api.com/v4/latest/MYR', {
      signal: controller2.signal,
    });
    clearTimeout(timer2);

    if (res2.ok) {
      const data2 = await res2.json();
      if (data2?.rates && typeof data2.rates.IDR === 'number' && data2.rates.IDR > 0) {
        const rate = Math.round(data2.rates.IDR * 100) / 100;
        const result: GlobalExchangeRate = {
          rate,
          lastUpdated: new Date().toISOString(),
          isLive: true,
          source: 'live',
        };
        localStorage.setItem(RATE_CACHE_KEY, JSON.stringify(result));
        return result;
      }
    }
  } catch {
    // Fall through to cached/fallback
  }

  return loadCachedGlobalRate();
}
