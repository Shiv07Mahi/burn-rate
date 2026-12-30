import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MonthRecord } from '../../engine';
import { usd } from '../format';

export function CashChart({ history, height = 200 }: { history: MonthRecord[]; height?: number }) {
  const data = history.map((h) => ({ month: h.month, cash: Math.round(h.cashEnd), mrr: Math.round(h.mrr) }));
  if (data.length < 2) {
    return <div className="flex h-24 items-center justify-center text-sm text-dim">The chart fills in after month 2.</div>;
  }
  return (
    <>
    <div className="grid grid-cols-2 gap-3 sm:hidden" aria-label="Sparklines of cash and MRR by month" role="img">
      <div><div className="text-[11px] text-dim">Cash</div><Sparkline values={data.map((d) => d.cash)} className="text-fg" /></div>
      <div><div className="text-[11px] text-dim">MRR</div><Sparkline values={data.map((d) => d.mrr)} className="text-accent" /></div>
    </div>
    <div style={{ height }} className="hidden sm:block" aria-label="Line chart of cash and MRR by month" role="img">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 5, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#2c3160" strokeDasharray="3 3" />
          <XAxis dataKey="month" stroke="#9aa0c8" fontSize={11} tickLine={false} />
          <YAxis yAxisId="cash" stroke="#9aa0c8" fontSize={11} tickFormatter={(v: number) => usd(v)} width={56} />
          <YAxis yAxisId="mrr" orientation="right" stroke="#9aa0c8" fontSize={11} tickFormatter={(v: number) => usd(v)} width={52} />
          <Tooltip contentStyle={{ background: '#12152b', border: '1px solid #2c3160', fontSize: 12 }} formatter={(v) => usd(Number(v))} labelFormatter={(m) => `Month ${m}`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line yAxisId="cash" type="monotone" dataKey="cash" name="Cash" stroke="#eeeaff" dot={false} strokeWidth={2} isAnimationActive={false} />
          <Line yAxisId="mrr" type="monotone" dataKey="mrr" name="MRR" stroke="#5cf28a" dot={false} strokeWidth={2} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
    </>
  );
}

export function Sparkline({ values, className = '' }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - ((v - min) / span) * 28}`).join(' ');
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className={`h-8 w-full ${className}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
