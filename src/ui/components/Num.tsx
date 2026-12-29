import type { ReactNode } from 'react';

/** A labelled number with a tooltip that shows its formula and this month's inputs. */
export function Num({ label, value, tip, className = '', big = false }: { label: string; value: ReactNode; tip?: string; className?: string; big?: boolean }) {
  return (
    <div className="tip min-w-0" tabIndex={tip ? 0 : undefined} aria-label={tip ? `${label}. ${tip}` : undefined}>
      <div className="text-[11px] uppercase tracking-wider text-dim">{label}</div>
      <div className={`num ${big ? 'text-3xl sm:text-4xl font-semibold' : 'text-lg'} ${className}`}>{value}</div>
      {tip && (
        <div className="tip-body" role="tooltip">
          {tip}
        </div>
      )}
    </div>
  );
}
