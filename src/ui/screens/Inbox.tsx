import { useState } from 'react';
import { Button, Frame } from '../components/ui';

interface Item {
  id: string;
  at: string;
  type: 'bug' | 'review';
  message: string;
  rating?: number;
  contact?: string;
  page?: string;
  mode?: string;
  theme?: string;
  month?: number;
  ua?: string;
}

/** The owner's feedback inbox. The key is FEEDBACK_ADMIN_KEY from Vercel, kept only in this tab's memory. */
export function InboxScreen() {
  const [key, setKey] = useState('');
  const [items, setItems] = useState<Item[] | null>(null);
  const [filter, setFilter] = useState<'all' | 'bug' | 'review'>('all');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setError('');
    setLoading(true);
    try {
      const r = await fetch('/api/feedback', { headers: { 'x-admin-key': key } });
      const j = (await r.json().catch(() => ({}))) as { items?: Item[]; error?: string };
      if (!r.ok) throw new Error(j.error ?? 'Could not load');
      setItems(j.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load');
    } finally {
      setLoading(false);
    }
  };

  const shown = (items ?? []).filter((i) => filter === 'all' || i.type === filter);
  const reviews = (items ?? []).filter((i) => i.type === 'review' && i.rating);
  const avg = reviews.length ? reviews.reduce((a, b) => a + (b.rating ?? 0), 0) / reviews.length : null;

  return (
    <div className="grid gap-5">
      <div>
        <div className="pix text-[11px] uppercase text-cyan">Owner only</div>
        <h1 className="display text-3xl">Feedback inbox</h1>
      </div>
      {items === null ? (
        <Frame>
          <form className="grid gap-3 sm:max-w-md" onSubmit={(e) => { e.preventDefault(); void load(); }}>
            <label className="grid gap-1 text-sm">
              <span className="pix text-[10px] uppercase text-dim">Admin key (FEEDBACK_ADMIN_KEY in Vercel)</span>
              <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" className="border-2 border-line bg-ink px-3 py-2 text-base" />
            </label>
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
            <Button type="submit" disabled={loading || key.length === 0}>{loading ? 'Loading…' : 'Open inbox'}</Button>
          </form>
        </Frame>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'bug', 'review'] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
                className={`pix min-h-10 px-3 text-[11px] uppercase ${filter === f ? 'bg-panel2 text-accent' : 'text-dim'}`}>
                {f === 'all' ? `All ${items.length}` : f === 'bug' ? `Bugs ${items.filter((i) => i.type === 'bug').length}` : `Reviews ${items.filter((i) => i.type === 'review').length}`}
              </button>
            ))}
            {avg !== null && <span className="num ml-auto text-sm text-warn">★ {avg.toFixed(1)} from {reviews.length}</span>}
            <Button kind="ghost" onClick={() => void load()}>Refresh</Button>
          </div>
          {shown.length === 0 ? <p className="text-dim">Nothing here yet.</p> : (
            <div className="grid gap-3">
              {shown.map((i) => (
                <Frame key={i.id}>
                  <div className="pix flex flex-wrap gap-x-3 text-[10px] uppercase text-dim">
                    <span className={i.type === 'bug' ? 'text-fire' : 'text-accent'}>{i.type}</span>
                    {i.rating && <span className="text-warn">{'★'.repeat(i.rating)}</span>}
                    <span>{new Date(i.at).toLocaleString()}</span>
                    {i.page && <span>{i.page}</span>}
                    {i.mode && <span>{i.mode}</span>}
                    {i.month && <span>month {i.month}</span>}
                    {i.theme && <span>{i.theme}</span>}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words">{i.message}</p>
                  {i.contact && <p className="mt-2 text-sm text-cyan break-words">Contact: {i.contact}</p>}
                  {i.ua && <p className="mt-1 text-xs text-line break-words">{i.ua}</p>}
                </Frame>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
