import type { Waterfall } from '../../engine';
import { usd } from '../format';

const COLORS: Record<string, string> = { debt: '#f87171', investor: '#60a5fa', founder: '#4ade80', angel: '#a78bfa', pool: '#facc15', lender: '#fb923c' };

export function WaterfallBar({ w }: { w: Waterfall }) {
  const parts: Array<{ key: string; label: string; value: number; color: string }> = [];
  for (const p of w.payouts) {
    if (p.kind === 'debt') parts.push({ key: 'debt', label: 'Venture debt', value: p.total, color: COLORS.debt });
  }
  for (const p of w.payouts) {
    if (p.kind === 'investor' && p.preference > 0) parts.push({ key: `${p.id}-pref`, label: `${p.name} preference`, value: p.preference, color: COLORS.investor });
  }
  for (const p of w.payouts) {
    if (p.kind !== 'debt' && p.common > 0) parts.push({ key: `${p.id}-common`, label: `${p.name}${p.kind === 'investor' ? ' (common)' : ''}`, value: p.common, color: COLORS[p.kind] ?? '#94a3b3' });
  }
  const total = Math.max(1, w.exitValue);
  return (
    <div>
      <div className="flex h-6 w-full overflow-hidden rounded" role="img" aria-label={`Exit waterfall of ${usd(w.exitValue)}`}>
        {parts.map((p) => (
          <div key={p.key} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} title={`${p.label}: ${usd(p.value)}`} />
        ))}
      </div>
      <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: p.color }} />{p.label}</span>
            <span className="num">{usd(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
