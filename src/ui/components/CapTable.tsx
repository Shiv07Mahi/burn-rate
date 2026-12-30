import type { Holder } from '../../engine';
import { totalShares } from '../../engine';

export function CapTable({ cap, highlight }: { cap: Holder[]; highlight?: string }) {
  const total = totalShares(cap);
  return (
    <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-[11px] uppercase tracking-wider text-dim">
          <th className="py-1 font-medium">Holder</th>
          <th className="py-1 text-right font-medium">Shares</th>
          <th className="py-1 text-right font-medium">Stake</th>
        </tr>
      </thead>
      <tbody>
        {cap.map((h) => (
          <tr key={h.id} className={`border-t border-line ${h.id === highlight ? 'text-accent' : ''}`}>
            <td className="py-1">{h.name}{h.pref ? <span className="text-dim"> · {h.pref.multiple}x {h.pref.participating ? 'participating' : 'non-participating'}</span> : null}</td>
            <td className="num py-1 text-right">{h.shares.toLocaleString('en-US')}</td>
            <td className="num py-1 text-right">{((h.shares / total) * 100).toFixed(1)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
