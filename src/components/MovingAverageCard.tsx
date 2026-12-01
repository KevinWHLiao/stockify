import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { formatQuotePrice } from '../lib/format';
import { movingAverages, type MovingAverageSet } from '../lib/movingAverage';
import { fetchStockCloses } from '../services/beta';
import type { Market } from '../types';
import { colors, pnlColor } from '../theme';
import { T } from './Text';

function Line({
  label,
  period,
  value,
  price,
}: {
  label: string;
  period: string;
  value: number | null;
  price: number | null;
}) {
  const gap = value != null && price != null ? price - value : null;
  return (
    <View style={cell}>
      <T style={labelText}>
        {label} · {period}
      </T>
      <T style={[valueText, { color: gap == null ? colors.text : pnlColor(gap) }]}>
        {value == null ? '—' : formatQuotePrice(value)}
      </T>
      <T style={gapText}>
        {gap == null ? '樣本不足' : gap > 0.0000001 ? '現價在上方' : gap < -0.0000001 ? '現價在下方' : '貼近均線'}
      </T>
    </View>
  );
}

export function MovingAverageCard({
  symbol,
  market,
  price,
}: {
  symbol: string;
  market: Market;
  price: number | null;
}) {
  const [state, setState] = useState<'loading' | 'ready'>('loading');
  const [averages, setAverages] = useState<MovingAverageSet | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    setAverages(null);
    void fetchStockCloses(symbol, market).then((points) => {
      if (cancelled) return;
      setAverages(movingAverages(points.map((point) => point.close)));
      setState('ready');
    });
    return () => {
      cancelled = true;
    };
  }, [symbol, market]);

  return (
    <View style={card}>
      <T style={title}>均線</T>
      <View style={grid}>
        <Line label="月線" period="20日" value={averages?.month ?? null} price={price} />
        <Line label="季線" period="60日" value={averages?.quarter ?? null} price={price} />
        <Line label="年線" period="240日" value={averages?.year ?? null} price={price} />
      </View>
      <T style={hint}>
        {state === 'loading'
          ? '用近一年收盤價計算中。'
          : averages && averages.days > 0
            ? `依最近 ${averages.days} 個交易日收盤價。月線 20 日、季線 60 日、年線 240 日。顏色只表示現價在均線上或下，不是投資建議。`
            : '這檔目前沒有足夠的日收盤價，算不出均線。'}
      </T>
    </View>
  );
}

const card = {
  marginHorizontal: 16,
  marginTop: 8,
  paddingHorizontal: 16,
  paddingTop: 14,
  paddingBottom: 12,
  borderRadius: 16,
  backgroundColor: colors.surface,
};
const title = { color: colors.text, fontSize: 16, fontWeight: '800' as const };
const grid = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, marginTop: 4 };
const cell = { width: '50%' as const, paddingVertical: 8, paddingRight: 8 };
const labelText = { color: colors.muted, fontSize: 12, fontWeight: '700' as const };
const valueText = { marginTop: 4, fontSize: 18, fontWeight: '800' as const };
const gapText = { marginTop: 3, color: colors.muted, fontSize: 11 };
const hint = { marginTop: 6, color: colors.muted, fontSize: 12, lineHeight: 18 };
