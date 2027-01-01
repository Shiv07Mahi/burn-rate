import { useState } from 'react';
import { MAX_STARS, MODES, MODE_IDS, totalStars } from '../../engine';
import { usd } from '../format';
import { authenticate, modeLocked, signOut, useAccount, useProgress } from '../progress';
import { Button, Modal } from './ui';

export function AccountModal({ onClose }: { onClose: () => void }) {
  const account = useAccount();
  const progress = useProgress();
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [code, setCode] = useState('');
  const [newCode, setNewCode] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) return setError('Usernames are 3 to 16 letters, numbers or underscores.');
    if (password.length < 8) return setError('Passwords are at least 8 characters.');
    setBusy(true);
    try {
      const rc = await authenticate(mode, username, password, mode === 'recover' ? code : undefined);
      if (rc) setNewCode(rc);
      setPassword('');
      setCode('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (account && newCode) {
    return (
      <Modal title="Save your recovery code" kicker="Shown once" label="Recovery code">
        <p className="text-sm">This code is the only way back in if you forget your password, because we store no email. Write it down or keep it in a password manager.</p>
        <p className="num mt-4 select-all bg-ink p-4 text-center text-2xl tracking-widest text-accent" data-testid="recovery-code">{newCode}</p>
        <Button onClick={() => setNewCode(null)} className="mt-5" testId="recovery-saved">I saved it</Button>
      </Modal>
    );
  }

  if (account) {
    return (
      <Modal title={account.username} kicker="Your account" label="Your account">
        <dl className="num grid grid-cols-2 gap-y-2 text-sm">
          <dt className="text-dim">Games finished</dt><dd className="text-right">{progress.games}</dd>
          <dt className="text-dim">Badges</dt><dd className="text-right">{progress.badges.length}</dd>
          <dt className="text-dim">Campaign stars</dt><dd className="text-right text-warn">★ {totalStars(progress.levels ?? {})} / {MAX_STARS}</dd>
          <dt className="text-dim">Hard mode</dt><dd className="text-right">{modeLocked('hard', progress) ? 'Locked' : 'Unlocked'}</dd>
          <dt className="text-dim">Nightmare mode</dt><dd className="text-right">{modeLocked('brutal', progress) ? 'Locked' : 'Unlocked'}</dd>
          {MODE_IDS.map((m) => (
            <div key={m} className="contents"><dt className="text-dim">Best on {MODES[m].name}</dt><dd className="text-right">{progress.best[m] !== undefined ? usd(progress.best[m]!) : '-'}</dd></div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-dim">Your progress saves to your account and follows you to any device. Campaign stars, badges, best scores and 30 days of history sync.</p>
        <div className="mt-5 flex gap-3">
          <Button onClick={onClose} testId="account-close">Done</Button>
          <Button kind="ghost" onClick={() => { signOut(); onClose(); }} testId="sign-out">Sign out</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create an account' : 'Reset your password'} kicker="Optional" label="Account">
      <p className="text-sm text-dim">{mode === 'recover' ? 'Enter your username, the recovery code you saved at sign-up, and a new password.' : 'An account keeps your history, unlocks, badges and looks, so they follow you to any device. You can always play as a guest.'}</p>
      <form className="mt-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <label className="grid gap-1 text-sm">
          <span className="pix text-[10px] uppercase text-dim">Username</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" maxLength={16} className="num border-2 border-line bg-ink px-3 py-2" data-testid="auth-username" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="pix text-[10px] uppercase text-dim">Password</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} maxLength={72} className="num border-2 border-line bg-ink px-3 py-2" data-testid="auth-password" />
        </label>
        {mode === 'recover' && (
          <label className="grid gap-1 text-sm">
            <span className="pix text-[10px] uppercase text-dim">Recovery code</span>
            <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" maxLength={20} placeholder="XXXX-XXXX-XXXX" className="num border-2 border-line bg-ink px-3 py-2 uppercase" data-testid="auth-code" />
          </label>
        )}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy} testId="auth-submit">{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Reset password'}</Button>
          <button type="button" className="pix text-[10px] uppercase text-cyan hover:underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}
          </button>
          {mode === 'login' && (
            <button type="button" className="pix text-[10px] uppercase text-dim hover:underline" onClick={() => { setMode('recover'); setError(''); }}>Forgot password?</button>
          )}
        </div>
      </form>
      <details className="mt-5 text-xs text-dim">
        <summary className="cursor-pointer text-fg">What we store</summary>
        <p className="mt-2">Your username, scrambled (bcrypt) versions of your password and recovery code, and your game progress: a summary of each run in the last 30 days, unlocks, badges, best payouts, looks, theme and music setting. No email, no real name, no tracking. The moves of each run stay in your browser.</p>
      </details>
      <Button kind="ghost" onClick={onClose} className="mt-4" testId="auth-cancel">Keep playing as a guest</Button>
    </Modal>
  );
}
