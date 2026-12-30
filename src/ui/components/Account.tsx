import { useState } from 'react';
import { MODES, MODE_IDS } from '../../engine';
import { usd } from '../format';
import { authenticate, signOut, useAccount, useProgress } from '../progress';
import { Button, Modal } from './ui';

export function AccountModal({ onClose }: { onClose: () => void }) {
  const account = useAccount();
  const progress = useProgress();
  const [mode, setMode] = useState<'login' | 'register'>('login');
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
      await authenticate(mode, username, password);
      setPassword('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (account) {
    return (
      <Modal title={account.username} kicker="Your account" label="Your account">
        <dl className="num grid grid-cols-2 gap-y-2 text-sm">
          <dt className="text-dim">Games finished</dt><dd className="text-right">{progress.games}</dd>
          <dt className="text-dim">Badges</dt><dd className="text-right">{progress.badges.length}</dd>
          <dt className="text-dim">Hard mode</dt><dd className="text-right">{progress.hardUnlocked ? 'Unlocked' : 'Locked'}</dd>
          {MODE_IDS.map((m) => (
            <div key={m} className="contents"><dt className="text-dim">Best on {MODES[m].name}</dt><dd className="text-right">{progress.best[m] !== undefined ? usd(progress.best[m]!) : '-'}</dd></div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-dim">Your progress saves to your account and follows you to any device. Daily runs you submit go on the board under your username.</p>
        <div className="mt-5 flex gap-3">
          <Button onClick={onClose} testId="account-close">Done</Button>
          <Button kind="ghost" onClick={() => { signOut(); onClose(); }} testId="sign-out">Sign out</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={mode === 'login' ? 'Sign in' : 'Create an account'} kicker="Optional" label="Account">
      <p className="text-sm text-dim">An account saves your unlocks, badges and best scores so they follow you to any device. You can always play as a guest.</p>
      <form className="mt-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <label className="grid gap-1 text-sm">
          <span className="pix text-[10px] uppercase text-dim">Username</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" maxLength={16} className="num border-2 border-line bg-ink px-3 py-2" data-testid="auth-username" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="pix text-[10px] uppercase text-dim">Password</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} maxLength={72} className="num border-2 border-line bg-ink px-3 py-2" data-testid="auth-password" />
        </label>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy} testId="auth-submit">{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'}</Button>
          <button type="button" className="pix text-[10px] uppercase text-cyan hover:underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}
          </button>
        </div>
      </form>
      <details className="mt-5 text-xs text-dim">
        <summary className="cursor-pointer text-fg">What we store</summary>
        <p className="mt-2">Your username, a scrambled (bcrypt) version of your password, and your game progress: unlocks, badges, best payouts, games played, theme and music setting. No email, no real name, no tracking. There is no password reset because there is no email, so pick a password you will remember. Leaderboard entries keep your username and result for 90 days.</p>
      </details>
      <Button kind="ghost" onClick={onClose} className="mt-4" testId="auth-cancel">Keep playing as a guest</Button>
    </Modal>
  );
}
