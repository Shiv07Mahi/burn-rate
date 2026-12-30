import { useState } from 'react';
import { Button, Modal } from './ui';

export interface FeedbackContext {
  page: string;
  mode?: string;
  theme: string;
  month?: number;
}

/** Send a bug report or a review. Stored on the server for the owner to read. */
export function FeedbackModal({ onClose, ctx }: { onClose: () => void; ctx: FeedbackContext }) {
  const [type, setType] = useState<'bug' | 'review'>('bug');
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  const send = async () => {
    setError('');
    if (message.trim().length < 3) return setError('Write a few words first.');
    setState('sending');
    try {
      const r = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type, message, rating: type === 'review' ? rating : undefined, contact, website, ...ctx }),
      });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(j.error ?? 'Could not send. Try again in a minute.');
      setState('sent');
    } catch (e) {
      setState('idle');
      setError(e instanceof Error ? e.message : 'Could not send. Try again in a minute.');
    }
  };

  if (state === 'sent') {
    return (
      <Modal title="Thanks, got it" kicker="Feedback" label="Feedback sent" tone="accent">
        <p className="text-sm text-dim">{type === 'bug' ? 'Your bug report went straight to the builder.' : 'Your review went straight to the builder.'}</p>
        <Button onClick={onClose} className="mt-5" testId="feedback-done">Back to the game</Button>
      </Modal>
    );
  }

  return (
    <Modal title={type === 'bug' ? 'Report a bug' : 'Leave a review'} kicker="Feedback" label="Feedback">
      <div role="radiogroup" aria-label="Feedback type" className="grid grid-cols-2 gap-2">
        {(['bug', 'review'] as const).map((t) => (
          <button key={t} role="radio" aria-checked={type === t} onClick={() => setType(t)} data-testid={`feedback-${t}`}
            className={`frame min-h-11 p-2 text-left text-sm ${type === t ? 'frame-hot bg-panel2' : 'hover:bg-panel2'}`}>
            <div className="pix text-[10px] uppercase text-dim">{t === 'bug' ? 'Something broke' : 'What you think'}</div>
            <div className="display text-base">{t === 'bug' ? 'Bug' : 'Review'}</div>
          </button>
        ))}
      </div>
      <form className="mt-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {type === 'review' && (
          <div>
            <div className="pix mb-1 text-[10px] uppercase text-dim">Stars (optional)</div>
            <div className="flex gap-1" role="radiogroup" aria-label="Stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(rating === n ? null : n)}
                  className={`h-11 w-11 text-2xl ${rating !== null && n <= rating ? 'text-warn' : 'text-line'}`}>★</button>
              ))}
            </div>
          </div>
        )}
        <label className="grid gap-1 text-sm">
          <span className="pix text-[10px] uppercase text-dim">{type === 'bug' ? 'What happened, and what did you expect?' : 'Your review'}</span>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} rows={5} data-testid="feedback-message"
            className="border-2 border-line bg-ink px-3 py-2 text-base" placeholder={type === 'bug' ? 'In month 4 the chart went blank after I raised money.' : 'What did you like, and what should change?'} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="pix text-[10px] uppercase text-dim">Contact (optional, if you want a reply)</span>
          <input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={120} className="border-2 border-line bg-ink px-3 py-2 text-base" placeholder="Email or LinkedIn" />
        </label>
        <label className="absolute left-[-9999px]" aria-hidden="true">
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <p className="text-xs text-dim">We store your message, the page and theme you were on, and your browser type. Nothing else.</p>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={state === 'sending'} testId="feedback-send">{state === 'sending' ? 'Sending…' : 'Send'}</Button>
          <Button kind="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}
