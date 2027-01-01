// Progress lives in this browser and, if you sign in, in your account too.
// Unlocks and badges only grow, and best scores only go up.
import { useSyncExternalStore } from 'react';
import { LEVEL_IDS, PARAMS, type Decision, type GameConfig, type Mode } from '../engine';

export const THEMES = ['pixel', 'future', 'terminal'] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_INFO: Record<Theme, { name: string; blurb: string }> = {
  pixel: { name: 'Pixel', blurb: 'Hand-drawn pixel art at night. The default.' },
  future: { name: 'Futuristic', blurb: 'Neon holograms on a moving grid.' },
  terminal: { name: 'Terminal', blurb: 'Green phosphor on a 1980s trading screen.' },
};

export type RunKind = 'daily' | 'practice' | 'weekly' | 'challenge' | 'campaign';

/** One finished run. Decisions stay in this browser (for replays and ghosts); the rest syncs to your account. */
export interface HistoryEntry {
  id: string;
  date: string;
  kind: RunKind;
  mode: Mode;
  seed: string;
  company: string;
  outcome: string;
  payout: number;
  month: number;
  peakMrr: number;
  /** Campaign runs: the level and the stars it earned. */
  level?: string;
  stars?: number;
  decisions?: Decision[];
  config?: GameConfig;
}

export interface Progress {
  hardUnlocked: boolean;
  badges: string[];
  best: Partial<Record<Mode, number>>;
  games: number;
  theme: Theme;
  music: boolean;
  history: HistoryEntry[];
  streak: number;
  lastDaily: string;
  cosmetics: { office: string; outfit: string };
  /** Best stars per campaign level, 1 to 3. */
  levels: Record<string, number>;
}

export interface Account {
  username: string;
  token: string;
}

interface State {
  progress: Progress;
  account: Account | null;
}

const EMPTY: Progress = { hardUnlocked: false, badges: [], best: {}, games: 0, theme: 'pixel', music: false, history: [], streak: 0, lastDaily: '', cosmetics: { office: 'default', outfit: 'default' }, levels: {} };
export const HISTORY_DAYS = 30;
const PKEY = 'burnrate:progress';
const AKEY = 'burnrate:account';
/** The payout on Medium that unlocks Hard, and on Hard that unlocks Nightmare. */
export const HARD_UNLOCK_PAYOUT = 1_000_000;
export const BRUTAL_UNLOCK_PAYOUT = 1_000_000;

/** Is this difficulty still locked? Hard opens with $1M on Medium or campaign level 5;
 * Nightmare with $1M on Hard or campaign level 7. */
export function modeLocked(m: Mode, p: Progress): boolean {
  if (m === 'hard') return !(p.hardUnlocked || (p.levels?.seed ?? 0) >= 1);
  if (m === 'brutal') return !((p.best.hard ?? 0) >= BRUTAL_UNLOCK_PAYOUT || (p.levels?.winter ?? 0) >= 1);
  return false;
}

export function unlockText(m: Mode): string {
  if (m === 'hard') return 'Take home $1M on Medium, or clear campaign level 5, to unlock.';
  if (m === 'brutal') return 'Take home $1M on Hard, or clear campaign level 7, to unlock.';
  return '';
}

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

/** A theme that no longer exists falls back to Pixel. */
const validTheme = (p: Progress): Progress => {
  const q = p.levels && typeof p.levels === 'object' ? p : { ...p, levels: {} };
  return (THEMES as readonly string[]).includes(q.theme) ? q : { ...q, theme: 'pixel' };
};

let state: State = {
  progress: validTheme(read<Progress>(PKEY, EMPTY)),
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

const dayOffset = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
export const todayIso = () => new Date().toISOString().slice(0, 10);

/** Union by id, newest first, last 30 days. Local entries keep their decisions. */
export function mergeHistory(a: HistoryEntry[], b: HistoryEntry[]): HistoryEntry[] {
  const cutoff = dayOffset(todayIso(), -HISTORY_DAYS);
  const byId = new Map<string, HistoryEntry>();
  for (const e of [...a, ...b]) {
    const prev = byId.get(e.id);
    byId.set(e.id, prev ? { ...e, ...prev, decisions: prev.decisions ?? e.decisions, config: prev.config ?? e.config } : e);
  }
  return [...byId.values()].filter((e) => e.date >= cutoff).sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : x.id < y.id ? 1 : -1)).slice(0, 120);
}

export function merge(a: Progress, b: Partial<Progress>): Progress {
  const best = { ...a.best };
  for (const [m, v] of Object.entries(b.best ?? {})) best[m as Mode] = Math.max(best[m as Mode] ?? 0, v ?? 0);
  const later = (b.lastDaily ?? '') > a.lastDaily;
  const levels: Record<string, number> = { ...(a.levels ?? {}) };
  for (const [id, v] of Object.entries(b.levels ?? {})) {
    if (LEVEL_IDS.includes(id) && typeof v === 'number') levels[id] = Math.min(3, Math.max(levels[id] ?? 0, Math.round(v)));
  }
  return {
    hardUnlocked: a.hardUnlocked || !!b.hardUnlocked,
    badges: [...new Set([...a.badges, ...(b.badges ?? [])])],
    best,
    games: Math.max(a.games, b.games ?? 0),
    theme: (THEMES as readonly string[]).includes(b.theme ?? '') ? b.theme! : a.theme,
    music: b.music ?? a.music,
    history: mergeHistory(a.history ?? [], b.history ?? []),
    streak: later ? b.streak ?? a.streak : Math.max(a.streak, a.lastDaily === b.lastDaily ? b.streak ?? 0 : 0),
    lastDaily: later ? b.lastDaily! : a.lastDaily,
    cosmetics: { ...a.cosmetics, ...(b.cosmetics ?? {}) },
    levels,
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

/** The days in a row, up to today, with a finished daily run. */
export function streakAfter(p: Progress, date: string): number {
  if (p.lastDaily === date) return p.streak;
  if (p.lastDaily === dayOffset(date, -1)) return p.streak + 1;
  return 1;
}

/** Record a finished game. Returns true if this game unlocked Hard. */
export function recordFinish(entry: Omit<HistoryEntry, 'id'>, badges: string[]): boolean {
  const p = state.progress;
  const mode = entry.mode;
  const payout = entry.payout;
  const unlocks = mode === 'medium' && entry.kind !== 'campaign' && payout >= HARD_UNLOCK_PAYOUT && !p.hardUnlocked;
  const id = `${entry.date}-${entry.kind}-${mode}-${entry.seed.slice(-10)}-${Math.random().toString(36).slice(2, 8)}`;
  const daily = entry.kind === 'daily';
  // Campaign runs count for stars, not for the daily-mode best scores.
  const campaign = entry.kind === 'campaign' && entry.level;
  const next = merge({ ...p, games: p.games + 1, history: mergeHistory(p.history, [{ ...entry, id }]) }, {
    hardUnlocked: unlocks || p.hardUnlocked, badges,
    best: campaign ? {} : { [mode]: payout },
    levels: campaign && entry.stars ? { [entry.level!]: entry.stars } : {},
  });
  if (daily) {
    next.streak = streakAfter(p, entry.date);
    next.lastDaily = entry.date;
  }
  setProgress(next);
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
    // Decisions stay in this browser; only the summary of each run syncs.
    const body = { ...state.progress, history: state.progress.history.map(({ decisions: _d, config: _c, ...e }) => e) };
    const data = await call('/api/progress', { method: 'PUT', body: JSON.stringify(body) });
    if (data.progress) {
      state = { ...state, progress: merge(state.progress, data.progress as Progress) };
      write(PKEY, state.progress);
      emit();
    }
  } catch {
    /* offline: it syncs next time */
  }
}

/** Sign in, sign up or reset with a recovery code. Returns a new recovery code when there is one to show. */
export async function authenticate(action: 'login' | 'register' | 'recover', username: string, password: string, code?: string): Promise<string | undefined> {
  const data = await call('/api/auth', { method: 'POST', body: JSON.stringify({ action, username, password, code }) });
  const account = { username: String(data.username), token: String(data.token) };
  state = { account, progress: merge(state.progress, (data.progress ?? {}) as Partial<Progress>) };
  write(AKEY, account);
  write(PKEY, state.progress);
  emit();
  await push();
  return typeof data.recoveryCode === 'string' ? data.recoveryCode : undefined;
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
