import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { formatPrice } from '../lib/format';
import { reportLabel } from '../lib/fundamentals';
import { fetchFundamentals, type FundamentalQuote } from '../services/fundamentals';
import type { Market } from '../types';
import { colors } from '../theme';
import { T } from './Text';

function formatMultiple(value: number) {
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatNet(value: number) {
  const yi = value / 100_000_000;
  const text = Math.abs(yi).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (Math.abs(value) < 100_000_000) return `${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}元`;
  return `${value < 0 ? '-' : ''}${text}億`;
}

function describe(quote: FundamentalQuote) {
  const parts: string[] = [];
  if (quote.per) parts.push(`本益比是 ${quote.per.date.replace(/-/g, '/')} 交易所公布的數字。`);
  if (quote.eps || quote.netIncome) {
    const date = quote.netIncome?.date ?? quote.eps?.date ?? '';
    parts.push(`EPS 與本期淨利來自 ${reportLabel(date)} 財報。`);
  }
  if (quote.ttmEps) parts.push('近四季 EPS 是最近四個單季加總。');
  if (quote.target) {
    const range = quote.target.low != null && quote.target.high != null ? `，區間 ${formatPrice(quote.target.low)} 到 ${formatPrice(quote.target.high)}` : '';
    const count = quote.target.estimates != null ? `，${quote.target.estimates} 位預估` : '';
    parts.push(`法人目標價是 ${quote.target.date.replace(/-/g, '/')} 的平均${range}${count}。那是別人的預估，不是這支 App 的看法，也不是叫你買賣。`);
  } else {
    parts.push('法人目標價這台裝置目前讀不到。');
  }
  if (!quote.per && !quote.eps && !quote.netIncome && !quote.target) return '這檔目前沒有讀到本益比、EPS、淨利或目標價。ETF 通常沒有這些財報數字。';
  return parts.join('');
}

export function FundamentalsCard({ symbol, market }: { symbol: string; market: Market }) {
  const [state, setState] = useState<'loading' | 'ready'>('loading');
  const [quote, setQuote] = useState<FundamentalQuote | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    setQuote(null);
    void fetchFundamentals(symbol, market).then((value) => {
      if (cancelled) return;
      setQuote(value);
      setState('ready');
    });
    return () => {
      cancelled = true;
    };
  }, [symbol, market]);

  const cells = [
    ['本益比', quote?.per ? formatMultiple(quote.per.value) : '—'],
    ['單季 EPS', quote?.eps ? formatMultiple(quote.eps.value) : '—'],
    ['近四季 EPS', quote?.ttmEps ? formatMultiple(quote.ttmEps.value) : '—'],
    ['本期淨利', quote?.netIncome ? formatNet(quote.netIncome.value) : '—'],
    ['法人目標價', quote?.target ? formatPrice(quote.target.mean) : '—'],
  ];

  return (
    <View style={card}>
      <T style={title}>本益比與財報</T>
      <View style={grid}>
        {cells.map(([label, value]) => (
          <View key={label} style={cell}>
            <T style={labelText}>{label}</T>
            <T style={valueText}>{state === 'loading' ? '…' : value}</T>
          </View>
        ))}
      </View>
      <T style={hint}>{state === 'loading' ? '讀取交易所本益比和最近一季財報。' : quote ? describe(quote) : '這檔目前讀不到這些資料。'}</T>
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
const grid = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, marginTop: 8 };
const cell = { width: '50%' as const, paddingVertical: 8, paddingRight: 8 };
const labelText = { color: colors.muted, fontSize: 12 };
const valueText = { marginTop: 4, color: colors.text, fontSize: 18, fontWeight: '800' as const };
const hint = { marginTop: 6, color: colors.muted, fontSize: 12, lineHeight: 18 };
