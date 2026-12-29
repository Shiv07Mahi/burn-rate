import type { Decision } from '../engine';

export type Mode = 'daily' | 'practice';

export interface SavedRun {
  seed: string;
  mode: Mode;
  decisions: Decision[];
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

export const dailyDone = (date: string) => safe(() => localStorage.getItem(DONE_PREFIX + date) !== null, false);
export const markDailyDone = (date: string) => safe(() => localStorage.setItem(DONE_PREFIX + date, '1'), undefined);

export interface SubmittedInfo {
  rank: number;
  total: number;
  percentile: number;
}
export const loadSubmitted = (date: string): SubmittedInfo | null =>
  safe(() => {
    const raw = localStorage.getItem(SUBMITTED_PREFIX + date);
    return raw ? (JSON.parse(raw) as SubmittedInfo) : null;
  }, null);
export const saveSubmitted = (date: string, info: SubmittedInfo) => safe(() => localStorage.setItem(SUBMITTED_PREFIX + date, JSON.stringify(info)), undefined);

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
