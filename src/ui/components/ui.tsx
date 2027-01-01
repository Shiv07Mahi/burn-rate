import { useEffect, useRef, useState, type ReactNode } from 'react';
import { levelLabel, levelText, months, runwayLevel } from '../format';

export function Frame({ title, children, className = '', right, hot }: { title?: ReactNode; children: ReactNode; className?: string; right?: ReactNode; hot?: 'accent' | 'fire' }) {
  return (
    <section className={`frame p-4 ${hot === 'accent' ? 'frame-hot' : hot === 'fire' ? 'frame-fire' : ''} ${className}`}>
      {title && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="pix text-[11px] uppercase text-dim">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Button({ children, onClick, kind = 'primary', disabled, className = '', type = 'button', testId, title, autoFocus }: {
  children: ReactNode; onClick?: () => void; kind?: 'primary' | 'ghost' | 'fire'; disabled?: boolean; className?: string; type?: 'button' | 'submit'; testId?: string; title?: string; autoFocus?: boolean;
}) {
  return (
    <button type={type} title={title} data-testid={testId} disabled={disabled} onClick={onClick} autoFocus={autoFocus} className={`btn btn-${kind} ${className}`}>
      {children}
    </button>
  );
}

export function Modal({ title, children, label, tone, kicker }: { title: string; children: ReactNode; label?: string; tone?: 'fire' | 'accent' | 'danger'; kicker?: string }) {
  const color = tone === 'fire' ? 'text-fire' : tone === 'danger' ? 'text-danger' : tone === 'accent' ? 'text-accent' : 'text-cyan';
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/80 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={label ?? title}>
      <div className={`frame rise max-h-[88vh] w-full max-w-xl overflow-y-auto p-5 sm:p-6 ${tone === 'fire' || tone === 'danger' ? 'frame-fire shake' : ''}`}>
        {kicker && <div className={`pix mb-2 text-[11px] uppercase ${color}`}>{kicker}</div>}
        <h2 className="display mb-3 text-2xl leading-tight sm:text-3xl">{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** A labelled number with a plain-English tooltip and its formula. */
export function Num({ label, value, tip, formula, className = '', big = false }: { label: string; value: ReactNode; tip?: string; formula?: string; className?: string; big?: boolean }) {
  const has = !!(tip || formula);
  return (
    <div className="tip min-w-0" tabIndex={has ? 0 : undefined} aria-label={has ? `${label}. ${tip ?? ''} ${formula ?? ''}` : undefined}>
      <div className="pix flex items-center gap-1 text-[10px] uppercase text-dim">
        {label}
        {has && <span aria-hidden="true" className="text-line">?</span>}
      </div>
      <div className={`num ${big ? 'text-2xl font-bold sm:text-3xl' : 'text-base sm:text-lg'} ${className}`}>{value}</div>
      {has && (
        <div className="tip-body" role="tooltip">
          {tip}
          {formula && <span className="formula">{formula}</span>}
        </div>
      )}
    </div>
  );
}

/** Runway as a burning fuse: one block per month, up to 24. */
export function Fuse({ runway, tip }: { runway: number; tip: string }) {
  const lvl = runwayLevel(runway);
  const max = 24;
  const lit = Number.isFinite(runway) ? Math.max(0, Math.min(max, runway)) : max;
  const full = Math.floor(lit);
  const part = lit - full;
  const color = lvl === 'ok' ? 'bg-accent' : lvl === 'warn' ? 'bg-warn' : 'bg-danger';
  return (
    <div className="tip min-w-0" tabIndex={0} aria-label={`Runway ${months(runway)} months, ${levelLabel[lvl]}. ${tip}`}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="pix text-[10px] uppercase text-dim">Runway <span aria-hidden="true" className="text-line">?</span></div>
          <div className={`display text-4xl leading-none sm:text-5xl ${levelText[lvl]}`} data-testid="runway">
            {months(runway)}<span className="pix ml-1 text-sm text-dim">months</span>
          </div>
        </div>
        <div className={`pix text-[10px] uppercase ${levelText[lvl]}`}>{lvl === 'ok' ? 'Healthy' : lvl === 'warn' ? 'Under 12' : 'Danger'}</div>
      </div>
      <div className="mt-2 flex items-center gap-[3px]" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => (
          <div key={i} className={`h-3 flex-1 ${i < full ? color : i === full && part > 0 ? `${color} opacity-50` : 'bg-panel2'}`} />
        ))}
        {lit > 0 && lit < max && <span className="spark -ml-1 h-3 w-3 bg-warn" />}
      </div>
      <div className="tip-body" role="tooltip">
        {tip}
      </div>
    </div>
  );
}

export function MonthPips({ month, total = 36, history }: { month: number; total?: number; history: Array<{ runway: number }> }) {
  return (
    <div className="flex flex-wrap gap-[3px]" aria-label={`Month ${month} of ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const h = history[i];
        const cls = h ? (h.runway >= 12 ? 'bg-accent' : h.runway >= 6 ? 'bg-warn' : 'bg-danger') : i === month - 1 ? 'bg-cyan blink' : 'bg-panel2';
        return <span key={i} className={`h-2 w-2 ${cls}`} />;
      })}
    </div>
  );
}

export function Meter({ value, max = 100, label, tone }: { value: number; max?: number; label: string; tone: 'accent' | 'warn' | 'danger' | 'cyan' }) {
  const cls = { accent: 'bg-accent', warn: 'bg-warn', danger: 'bg-danger', cyan: 'bg-cyan' }[tone];
  const n = 10;
  const on = Math.round((value / max) * n);
  return (
    <div className="flex gap-[2px]" role="meter" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      {Array.from({ length: n }, (_, i) => <span key={i} className={`h-2.5 flex-1 ${i < on ? cls : 'bg-panel2'}`} />)}
    </div>
  );
}

/** Counts a number up or down when it changes. */
export function useTween(target: number, ms = 450, startFrom?: number): number {
  const [v, setV] = useState(startFrom ?? target);
  const from = useRef(startFrom ?? target);
  useEffect(() => {
    // Time from the first frame's own clock. A frame timestamp can be older than
    // performance.now(), which would push the count below its starting value.
    let start = -1;
    const a = from.current;
    let raf = 0;
    const step = (now: number) => {
      if (start < 0) start = now;
      const k = Math.max(0, Math.min(1, (now - start) / ms));
      const eased = 1 - (1 - k) * (1 - k);
      setV(a + (target - a) * eased);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    if (!Number.isFinite(target) || !Number.isFinite(a) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setV(target);
      from.current = target;
      return;
    }
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`pix text-[11px] uppercase text-accent ${className}`}>{children}</div>;
}
