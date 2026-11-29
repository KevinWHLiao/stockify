export interface ClosePoint {
  date: string;
  close: number;
}

export function closePoint(row: unknown): ClosePoint | null {
  if (!row || typeof row !== 'object') return null;
  const record = row as Record<string, unknown>;
  const date = typeof record.date === 'string' ? record.date.slice(0, 10) : '';
  const raw = record.Adj_Close ?? record.Close ?? record.close;
  const close = typeof raw === 'number' ? raw : Number(raw);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(close) || close <= 0) return null;
  return { date, close };
}

export interface BetaValue {
  beta: number;
  days: number;
}

function uniqueSorted(points: ClosePoint[]) {
  const byDate = new Map<string, number>();
  for (const point of points) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(point.date) || !Number.isFinite(point.close) || point.close <= 0) continue;
    byDate.set(point.date, point.close);
  }
  return [...byDate.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, close]) => ({ date, close }));
}

function returnsByDate(points: ClosePoint[]) {
  const bars = uniqueSorted(points);
  const returns = new Map<string, number>();
  for (let index = 1; index < bars.length; index += 1) {
    const previous = bars[index - 1].close;
    returns.set(bars[index].date, (bars[index].close - previous) / previous);
  }
  return returns;
}

/** 日報酬對大盤做迴歸。樣本少於 minimum 時不給數字。 */
export function betaFromCloses(stock: ClosePoint[], market: ClosePoint[], minimum = 60): BetaValue | null {
  const stockReturns = returnsByDate(stock);
  const marketReturns = returnsByDate(market);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [date, stockReturn] of stockReturns) {
    const marketReturn = marketReturns.get(date);
    if (marketReturn == null || !Number.isFinite(stockReturn)) continue;
    xs.push(marketReturn);
    ys.push(stockReturn);
  }
  if (xs.length < minimum) return null;
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const marketMean = mean(xs);
  const stockMean = mean(ys);
  let covariance = 0;
  let variance = 0;
  for (let index = 0; index < xs.length; index += 1) {
    const marketGap = xs[index] - marketMean;
    covariance += marketGap * (ys[index] - stockMean);
    variance += marketGap * marketGap;
  }
  if (variance === 0) return null;
  const beta = covariance / variance;
  if (!Number.isFinite(beta)) return null;
  return { beta, days: xs.length };
}
