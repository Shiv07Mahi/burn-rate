// Progress lives in this browser and, if you sign in, in your account too.
// Unlocks and badges only grow, and best scores only go up.
import { useSyncExternalStore } from 'react';
import { PARAMS, type Mode } from '../engine';

export type Theme = 'pixel' | 'future';

export interface Progress {
  hardUnlocked: boolean;
  badges: string[];
  best: Partial<Record<Mode, number>>;
  games: number;
  theme: Theme;
  music: boolean;
}

export interface Account {
  username: string;
  token: string;
}

interface State {
  progress: Progress;
  account: Account | null;
}

const EMPTY: Progress = { hardUnlocked: false, badges: [], best: {}, games: 0, theme: 'pixel', music: false };
const PKEY = 'burnrate:progress';
const AKEY = 'burnrate:account';
/** The payout on Medium that unlocks Hard. */
export const HARD_UNLOCK_PAYOUT = 1_000_000;

const read = <T,>(k: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(k);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* private mode */
  }
};

let state: State = {
  progress: read<Progress>(PKEY, EMPTY),
  account: (() => {
    const a = read<Partial<Account>>(AKEY, {});
    return a.username && a.token ? (a as Account) : null;
  })(),
};
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

export const useProgress = () => useSyncExternalStore(subscribe, () => state.progress, () => EMPTY);
export const useAccount = () => useSyncExternalStore(subscribe, () => state.account, () => null);
export const getProgress = () => state.progress;
export const getAccount = () => state.account;

export function merge(a: Progress, b: Partial<Progress>): Progress {
  const best = { ...a.best };
  for (const [m, v] of Object.entries(b.best ?? {})) best[m as Mode] = Math.max(best[m as Mode] ?? 0, v ?? 0);
  return {
    hardUnlocked: a.hardUnlocked || !!b.hardUnlocked,
    badges: [...new Set([...a.badges, ...(b.badges ?? [])])],
    best,
    games: Math.max(a.games, b.games ?? 0),
    theme: b.theme ?? a.theme,
    music: b.music ?? a.music,
  };
}

let pushTimer: number | undefined;
function setProgress(next: Progress) {
  state = { ...state, progress: next };
  write(PKEY, next);
  emit();
  if (state.account) {
    window.clearTimeout(pushTimer);
    pushTimer = window.setTimeout(() => void push(), 600);
  }
}

export const updateProgress = (patch: Partial<Progress>) => setProgress({ ...state.progress, ...patch });

/** Record a finished game. Returns true if this game unlocked Hard. */
export function recordFinish(mode: Mode, payout: number, badges: string[]): boolean {
  const p = state.progress;
  const unlocks = mode === 'medium' && payout >= HARD_UNLOCK_PAYOUT && !p.hardUnlocked;
  setProgress(merge({ ...p, games: p.games + 1 }, { hardUnlocked: unlocks || p.hardUnlocked, badges, best: { [mode]: payout } }));
  return unlocks;
}

async function call(path: string, init: RequestInit = {}) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (state.account) headers.authorization = `Bearer ${state.account.token}`;
  const res = await fetch(path, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) } });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.status === 401 && state.account) signOut();
  if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  return data;
}

async function push() {
  try {
    const data = await call('/api/progress', { method: 'PUT', body: JSON.stringify(state.progress) });
    if (data.progress) {
      state = { ...state, progress: merge(state.progress, data.progress as Progress) };
      write(PKEY, state.progress);
      emit();
    }
  } catch {
    /* offline: it syncs next time */
  }
}

export async function authenticate(action: 'login' | 'register', username: string, password: string): Promise<void> {
  const data = await call('/api/auth', { method: 'POST', body: JSON.stringify({ action, username, password }) });
  const account = { username: String(data.username), token: String(data.token) };
  state = { account, progress: merge(state.progress, (data.progress ?? {}) as Partial<Progress>) };
  write(AKEY, account);
  write(PKEY, state.progress);
  emit();
  await push();
}

export function signOut() {
  state = { ...state, account: null };
  write(AKEY, null);
  emit();
}

/** Pull the account's progress when the app opens. */
export async function syncOnLoad() {
  if (!state.account) return;
  try {
    const data = await call('/api/progress');
    state = { ...state, progress: merge(state.progress, (data.progress ?? {}) as Partial<Progress>) };
    write(PKEY, state.progress);
    emit();
    await push();
  } catch {
    /* ignore */
  }
}

export const authHeader = (): Record<string, string> => (state.account ? { authorization: `Bearer ${state.account.token}` } : {});
void PARAMS;
