import type { Decision, GameConfig, Mode as GameMode } from '../engine';

export type Mode = 'daily' | 'practice' | 'weekly' | 'challenge' | 'campaign';

export interface SavedRun {
  seed: string;
  mode: Mode;
  /** Missing on runs saved before modes existed: those are Medium, normal market. */
  config?: GameConfig;
  decisions: Decision[];
  /** A friend's score to beat, for runs started from a challenge link. */
  target?: { payout: number; name: string };
}

const RUN_KEY = 'burnrate:run';
const DONE_PREFIX = 'burnrate:done:';
const SUBMITTED_PREFIX = 'burnrate:submitted:';

const safe = <T,>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

export const todayUtc = () => new Date().toISOString().slice(0, 10);
export const yesterdayUtc = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

export function loadRun(): SavedRun | null {
  return safe(() => {
    const raw = localStorage.getItem(RUN_KEY);
    return raw ? (JSON.parse(raw) as SavedRun) : null;
  }, null);
}

export function saveRun(run: SavedRun | null) {
  safe(() => (run ? localStorage.setItem(RUN_KEY, JSON.stringify(run)) : localStorage.removeItem(RUN_KEY)), undefined);
}

// Medium keeps the original key, so a run from before modes still counts.
const modeKey = (date: string, mode: GameMode) => (mode === 'medium' ? date : `${mode}:${date}`);
export const dailyDone = (date: string, mode: GameMode = 'medium') => safe(() => localStorage.getItem(DONE_PREFIX + modeKey(date, mode)) !== null, false);
export const markDailyDone = (date: string, mode: GameMode = 'medium') => safe(() => localStorage.setItem(DONE_PREFIX + modeKey(date, mode), '1'), undefined);

export interface SubmittedInfo {
  rank: number;
  total: number;
  percentile: number;
}
export const loadSubmitted = (date: string, mode: GameMode = 'medium'): SubmittedInfo | null =>
  safe(() => {
    const raw = localStorage.getItem(SUBMITTED_PREFIX + modeKey(date, mode));
    return raw ? (JSON.parse(raw) as SubmittedInfo) : null;
  }, null);
export const saveSubmitted = (date: string, info: SubmittedInfo, mode: GameMode = 'medium') => safe(() => localStorage.setItem(SUBMITTED_PREFIX + modeKey(date, mode), JSON.stringify(info)), undefined);

export function deviceId(): string {
  return safe(() => {
    let id = localStorage.getItem('burnrate:device');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('burnrate:device', id);
    }
    return id;
  }, 'anonymous-device');
}

export const loadNickname = () => safe(() => localStorage.getItem('burnrate:nick') ?? '', '');
export const saveNickname = (n: string) => safe(() => localStorage.setItem('burnrate:nick', n), undefined);

export function randomPracticeSeed(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const buf = new Uint32Array(8);
  crypto.getRandomValues(buf);
  let out = '';
  for (const x of buf) out += chars[x % chars.length];
  return `practice-${out}`;
}
