import { Area, AreaChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MonthRecord } from '../../engine';
import { usd } from '../format';
import { useProgress } from '../progress';

/** The theme's colours, read from its CSS variables, for charts drawn in SVG. */
export function useThemeColors() {
  const theme = useProgress().theme;
  const css = typeof window !== 'undefined' ? getComputedStyle(document.documentElement) : null;
  const v = (name: string, fallback: string) => (css?.getPropertyValue(name).trim() || fallback);
  void theme;
  return {
    fg: v('--color-fg', '#eeeaff'), dim: v('--color-dim', '#9aa0c8'), line: v('--color-line', '#2c3160'), panel: v('--color-panel', '#12152b'),
    accent: v('--color-accent', '#5cf28a'), fire: v('--color-fire', '#ff7a29'), cyan: v('--color-cyan', '#7df9ff'), warn: v('--color-warn', '#ffd23f'),
  };
}

export function CashChart({ history, height = 200, ghost, ghostLabel = 'Your best' }: { history: MonthRecord[]; height?: number; ghost?: MonthRecord[]; ghostLabel?: string }) {
  const c = useThemeColors();
  const n = Math.max(history.length, ghost?.length ?? 0);
  const data = Array.from({ length: n }, (_, i) => ({
    month: i + 1,
    cash: history[i] ? Math.round(history[i].cashEnd) : undefined,
    mrr: history[i] ? Math.round(history[i].mrr) : undefined,
    ghost: ghost?.[i] ? Math.round(ghost[i].cashEnd) : undefined,
  }));
  if (data.length < 2) {
    return <div className="flex h-24 items-center justify-center text-sm text-dim">The chart fills in after month 2.</div>;
  }
  return (
    <>
    <div className="grid grid-cols-2 gap-3 sm:hidden" aria-label="Sparklines of cash and MRR by month" role="img">
      <div><div className="text-[11px] text-dim">Cash</div><Sparkline values={data.filter((d) => d.cash !== undefined).map((d) => d.cash as number)} className="text-fg" /></div>
      <div><div className="text-[11px] text-dim">MRR</div><Sparkline values={data.filter((d) => d.mrr !== undefined).map((d) => d.mrr as number)} className="text-accent" /></div>
    </div>
    <div style={{ height }} className="hidden sm:block" aria-label="Line chart of cash and MRR by month" role="img">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 5, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={c.line} strokeDasharray="3 3" />
          <XAxis dataKey="month" stroke={c.dim} fontSize={11} tickLine={false} />
          <YAxis yAxisId="cash" stroke={c.dim} fontSize={11} tickFormatter={(v: number) => usd(v)} width={56} />
          <YAxis yAxisId="mrr" orientation="right" stroke={c.dim} fontSize={11} tickFormatter={(v: number) => usd(v)} width={52} />
          <Tooltip contentStyle={{ background: c.panel, border: `1px solid ${c.line}`, fontSize: 12, color: c.fg }} formatter={(v) => usd(Number(v))} labelFormatter={(m) => `Month ${m}`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line yAxisId="cash" type="monotone" dataKey="cash" name="Cash" stroke={c.fg} dot={false} strokeWidth={2} isAnimationActive={false} connectNulls />
          <Line yAxisId="mrr" type="monotone" dataKey="mrr" name="MRR" stroke={c.accent} dot={false} strokeWidth={2} isAnimationActive={false} connectNulls />
          {ghost && <Line yAxisId="cash" type="monotone" dataKey="ghost" name={`${ghostLabel} (cash)`} stroke={c.cyan} strokeDasharray="5 4" dot={false} strokeWidth={2} isAnimationActive={false} connectNulls />}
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

/** Your share of the company, month by month. */
export function OwnershipChart({ points, height = 160 }: { points: Array<{ month: number; you: number }>; height?: number }) {
  const c = useThemeColors();
  if (points.length < 2) return null;
  return (
    <div style={{ height }} aria-label="Your ownership by month" role="img">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points.map((p) => ({ month: p.month, you: Math.round(p.you * 1000) / 10 }))} margin={{ top: 5, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={c.line} strokeDasharray="3 3" />
          <XAxis dataKey="month" stroke={c.dim} fontSize={11} tickLine={false} />
          <YAxis stroke={c.dim} fontSize={11} domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} width={40} />
          <Tooltip contentStyle={{ background: c.panel, border: `1px solid ${c.line}`, fontSize: 12, color: c.fg }} formatter={(v) => `${v}%`} labelFormatter={(m) => `Month ${m}`} />
          <Area type="stepAfter" dataKey="you" name="You own" stroke={c.warn} fill={c.warn} fillOpacity={0.15} strokeWidth={2} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
