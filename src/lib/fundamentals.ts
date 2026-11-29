export interface StatementPoint {
  date: string;
  type: string;
  value: number;
}

export interface PerPoint {
  date: string;
  per: number;
}

export interface TargetQuote {
  mean: number;
  low: number | null;
  high: number | null;
  estimates: number | null;
  date: string;
  currency: string;
}

export function reportLabel(date: string) {
  const [year, month, day] = date.split('-');
  const quarter = month === '03' ? '第1季' : month === '06' ? '第2季' : month === '09' ? '第3季' : month === '12' ? '第4季' : '';
  if (!year || !month || !day) return date;
  return quarter ? `${year}/${month}/${day} ${quarter}` : `${year}/${month}/${day}`;
}

export function latestStatement(rows: StatementPoint[], type: string) {
  return rows
    .filter((row) => row.type === type && row.date && Number.isFinite(row.value))
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
}

export function trailingEps(rows: StatementPoint[]) {
  const byDate = new Map<string, number>();
  for (const row of rows) {
    if (row.type !== 'EPS' || !row.date || !Number.isFinite(row.value)) continue;
    byDate.set(row.date, row.value);
  }
  const dates = [...byDate.keys()].sort();
  const last = dates.slice(-4);
  if (last.length < 4) return null;
  const value = last.reduce((sum, date) => sum + (byDate.get(date) ?? 0), 0);
  if (!Number.isFinite(value)) return null;
  return { value, from: last[0], to: last[last.length - 1] };
}

export function latestPer(rows: PerPoint[]) {
  return rows
    .filter((row) => row.date && Number.isFinite(row.per) && row.per > 0)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
}

export function parseCnyesTarget(html: string): TargetQuote | null {
  const marker = '"targetValuation":';
  const start = html.indexOf(marker);
  if (start < 0) return null;
  const jsonStart = start + marker.length;
  if (html[jsonStart] !== '{') return null;
  let depth = 0;
  let end = -1;
  for (let index = jsonStart; index < html.length; index += 1) {
    const char = html[index];
    if (char === '{') depth += 1;
    if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        end = index;
        break;
      }
    }
  }
  if (end < 0) return null;
  try {
    const raw = JSON.parse(html.slice(jsonStart, end + 1)) as {
      feMean?: unknown;
      feLow?: unknown;
      feHigh?: unknown;
      numEst?: unknown;
      rateDate?: unknown;
      currency?: unknown;
    };
    const mean = typeof raw.feMean === 'number' ? raw.feMean : Number(raw.feMean);
    const low = typeof raw.feLow === 'number' ? raw.feLow : Number(raw.feLow);
    const high = typeof raw.feHigh === 'number' ? raw.feHigh : Number(raw.feHigh);
    const estimates = typeof raw.numEst === 'number' ? raw.numEst : Number(raw.numEst);
    const date = typeof raw.rateDate === 'string' ? raw.rateDate : '';
    const currency = typeof raw.currency === 'string' ? raw.currency : '';
    if (!Number.isFinite(mean) || mean <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    return {
      mean,
      low: Number.isFinite(low) && low > 0 ? low : null,
      high: Number.isFinite(high) && high > 0 ? high : null,
      estimates: Number.isFinite(estimates) && estimates > 0 ? estimates : null,
      date,
      currency,
    };
  } catch {
    return null;
  }
}
