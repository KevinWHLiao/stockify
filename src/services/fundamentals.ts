import { latestPer, latestStatement, parseCnyesTarget, trailingEps, type PerPoint, type StatementPoint, type TargetQuote } from '../lib/fundamentals';
import { todayTaipei } from '../lib/time';
import type { Market } from '../types';

export interface FundamentalQuote {
  per: { value: number; date: string } | null;
  eps: { value: number; date: string } | null;
  ttmEps: { value: number; from: string; to: string } | null;
  netIncome: { value: number; date: string } | null;
  target: TargetQuote | null;
}

function daysAgo(days: number) {
  const [year, month, day] = todayTaipei().split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

async function getJson(url: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`fundamentals ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function isUsSymbol(symbol: string, market: Market) {
  if (market === 'us') return true;
  return /^[A-Za-z]{1,5}$/.test(symbol) && symbol.toLowerCase() !== 'txf';
}

async function loadStatements(symbol: string): Promise<StatementPoint[]> {
  const data = await getJson(
    `https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockFinancialStatements&data_id=${encodeURIComponent(symbol)}&start_date=${daysAgo(800)}`,
  );
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows.flatMap((row: { date?: unknown; type?: unknown; value?: unknown }) => {
    const date = typeof row.date === 'string' ? row.date : '';
    const type = typeof row.type === 'string' ? row.type : '';
    const value = typeof row.value === 'number' ? row.value : Number(row.value);
    if (!date || !type || !Number.isFinite(value)) return [];
    return [{ date, type, value }];
  });
}

async function loadPer(symbol: string): Promise<PerPoint[]> {
  const data = await getJson(
    `https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockPER&data_id=${encodeURIComponent(symbol)}&start_date=${daysAgo(40)}`,
  );
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows.flatMap((row: { date?: unknown; PER?: unknown }) => {
    const date = typeof row.date === 'string' ? row.date : '';
    const per = typeof row.PER === 'number' ? row.PER : Number(row.PER);
    if (!date || !Number.isFinite(per)) return [];
    return [{ date, per }];
  });
}

async function loadTarget(symbol: string, us: boolean): Promise<TargetQuote | null> {
  const path = us ? 'usstock' : 'twstock';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`https://www.cnyes.com/${path}/${encodeURIComponent(symbol)}`, { signal: controller.signal });
    if (!response.ok) return null;
    return parseCnyesTarget(await response.text());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function settled<T>(task: Promise<T>, fallback: T) {
  try {
    return await task;
  } catch {
    return fallback;
  }
}

export async function fetchFundamentals(symbol: string, market: Market): Promise<FundamentalQuote> {
  const code = symbol.toUpperCase();
  const us = isUsSymbol(code, market);
  if (us) {
    return { per: null, eps: null, ttmEps: null, netIncome: null, target: await loadTarget(code, true) };
  }
  const [statements, pers, target] = await Promise.all([
    settled(loadStatements(code), [] as StatementPoint[]),
    settled(loadPer(code), [] as PerPoint[]),
    loadTarget(code, false),
  ]);
  const per = latestPer(pers);
  const eps = latestStatement(statements, 'EPS');
  const netIncome = latestStatement(statements, 'IncomeAfterTaxes');
  return {
    per: per ? { value: per.per, date: per.date } : null,
    eps: eps ? { value: eps.value, date: eps.date } : null,
    ttmEps: trailingEps(statements),
    netIncome: netIncome ? { value: netIncome.value, date: netIncome.date } : null,
    target,
  };
}
