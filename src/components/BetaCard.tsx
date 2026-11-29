import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { fetchBeta, type BetaQuote } from '../services/beta';
import type { Market } from '../types';
import { colors } from '../theme';
import { T } from './Text';

export function BetaCard({ symbol, market }: { symbol: string; market: Market }) {
  const [state, setState] = useState<'loading' | 'ready' | 'empty'>('loading');
  const [quote, setQuote] = useState<BetaQuote | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    setQuote(null);
    void fetchBeta(symbol, market).then((value) => {
      if (cancelled) return;
      setQuote(value);
      setState(value ? 'ready' : 'empty');
    });
    return () => {
      cancelled = true;
    };
  }, [symbol, market]);

  const text =
    state === 'loading'
      ? '用近一年的日報酬計算中。'
      : state === 'empty'
        ? '這檔目前沒有足夠的日資料，算不出 beta。'
        : `近一年日報酬相對${quote?.benchmark}，樣本 ${quote?.days} 個交易日。大於 1 代表這段期間波動比大盤大，小於 1 代表波動比大盤小。這不是投資建議。`;

  return (
    <View style={card}>
      <T style={label}>Beta</T>
      <T style={value}>{quote ? quote.beta.toFixed(2) : state === 'loading' ? '…' : '—'}</T>
      <T style={hint}>{text}</T>
    </View>
  );
}

const card = {
  marginHorizontal: 16,
  marginTop: 8,
  paddingHorizontal: 16,
  paddingVertical: 14,
  borderRadius: 16,
  backgroundColor: colors.surface,
};
const label = { color: colors.muted, fontSize: 12 };
const value = { marginTop: 4, color: colors.text, fontSize: 28, fontWeight: '800' as const };
const hint = { marginTop: 6, color: colors.muted, fontSize: 12, lineHeight: 18 };
