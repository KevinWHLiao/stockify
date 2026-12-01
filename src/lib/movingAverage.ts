export interface MovingAverageSet {
  month: number | null;
  quarter: number | null;
  year: number | null;
  days: number;
}

/** 台股慣用：月線 20、季線 60、年線 240。收盤價要由舊到新。 */
export function movingAverages(closes: number[]): MovingAverageSet {
  const values = closes.filter((close) => Number.isFinite(close) && close > 0);
  const average = (period: number) => {
    if (values.length < period) return null;
    const slice = values.slice(-period);
    const sum = slice.reduce((total, close) => total + close, 0);
    const mean = sum / period;
    return Number.isFinite(mean) ? mean : null;
  };
  return {
    month: average(20),
    quarter: average(60),
    year: average(240),
    days: values.length,
  };
}
