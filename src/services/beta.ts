import { betaFromCloses, closePoint, type ClosePoint } from '../lib/beta';
import { todayTaipei } from '../lib/time';
import type { Market } from '../types';

export interface BetaQuote {
  beta: number;
  days: number;
  benchmark: string;
}

const seriesCache = new Map<string, Promise<ClosePoint[]>>();

function yearAgo() {
  const [year, month, day] = todayTaipei().split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - 370);
  return date.toISOString().slice(0, 10);
}

function parseCloses(data: unknown): ClosePoint[] {
  const rows = (data as { data?: unknown })?.data;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const point = closePoint(row);
    return point ? [point] : [];
  });
}

async function loadSeries(dataset: string, id: string) {
  const key = `${dataset}:${id}`;
  const cached = seriesCache.get(key);
  if (cached) return cached;
  const task = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const url = `https://api.finmindtrade.com/api/v4/data?dataset=${dataset}&data_id=${encodeURIComponent(id)}&start_date=${yearAgo()}`;
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`beta ${response.status}`);
      const points = parseCloses(await response.json());
      if (points.length === 0) seriesCache.delete(key);
      return points;
    } catch (error) {
      seriesCache.delete(key);
      throw error;
    } finally {
      clearTimeout(timer);
    }
  })();
  seriesCache.set(key, task);
  return task;
}

function usesUsBenchmark(symbol: string, market: Market) {
  if (market === 'us') return true;
  return /^[A-Za-z]{1,5}$/.test(symbol) && symbol.toLowerCase() !== 'txf';
}

export async function fetchStockCloses(symbol: string, market: Market): Promise<ClosePoint[]> {
  const us = usesUsBenchmark(symbol, market);
  const dataset = us ? 'USStockPrice' : 'TaiwanStockPrice';
  try {
    return await loadSeries(dataset, symbol.toUpperCase());
  } catch {
    return [];
  }
}

export async function fetchBeta(symbol: string, market: Market): Promise<BetaQuote | null> {
  const us = usesUsBenchmark(symbol, market);
  const dataset = us ? 'USStockPrice' : 'TaiwanStockPrice';
  const benchmarkId = us ? '^GSPC' : 'TAIEX';
  try {
    const [stock, benchmark] = await Promise.all([
      loadSeries(dataset, symbol.toUpperCase()),
      loadSeries(dataset, benchmarkId),
    ]);
    const value = betaFromCloses(stock, benchmark);
    if (!value) return null;
    return { ...value, benchmark: us ? '標普 500' : '加權指數' };
  } catch {
    return null;
  }
}
