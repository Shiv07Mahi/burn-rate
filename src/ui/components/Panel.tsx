import type { ReactNode } from 'react';

export function Panel({ title, children, className = '', right }: { title?: string; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={`rounded-lg border border-line bg-panel p-4 ${className}`}>
      {title && (
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-dim">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Button({ children, onClick, kind = 'primary', disabled, className = '', type = 'button', testId }: {
  children: ReactNode; onClick?: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; className?: string; type?: 'button' | 'submit'; testId?: string;
}) {
  const styles = {
    primary: 'bg-accent text-ink hover:bg-accent/90 font-semibold',
    ghost: 'border border-line text-fg hover:bg-panel2',
    danger: 'border border-danger/60 text-danger hover:bg-danger/10',
  }[kind];
  return (
    <button type={type} data-testid={testId} disabled={disabled} onClick={onClick} className={`rounded-md px-4 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${styles} ${className}`}>
      {children}
    </button>
  );
}

export function Modal({ title, children, label }: { title: string; children: ReactNode; label?: string }) {
  return (
    <div className="fixed inset-x-0 bottom-0 top-[var(--modal-top,0px)] z-40 flex items-end justify-center bg-ink/70 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={label ?? title}>
      <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl border border-line bg-panel p-5 shadow-2xl">
        <h2 className="mb-2 text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}
