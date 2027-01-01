// Optional accounts: a username and a password, nothing else. Passwords are
// hashed with bcrypt. Sessions are signed tokens (HS256) made with the
// AUTH_SECRET environment variable, which only lives in Vercel.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { BADGES, LEVEL_IDS, MODE_IDS, type Mode } from '../src/engine';
import { HttpError, validNickname } from './http';

export interface KV {
  get(key: string): Promise<string | null>;
  setNx(key: string, value: string): Promise<boolean>;
  set(key: string, value: string): Promise<void>;
  allow(bucket: string, limit: number, windowSeconds: number): Promise<boolean>;
}

export const THEMES = ['pixel', 'future', 'terminal'] as const;
export type Theme = (typeof THEMES)[number];

/** One finished run, as kept in your history. */
export interface HistoryEntry {
  id: string;
  date: string; // YYYY-MM-DD, UTC
  kind: 'daily' | 'practice' | 'weekly' | 'challenge' | 'campaign';
  mode: Mode;
  seed: string;
  company: string;
  outcome: string;
  payout: number;
  month: number;
  peakMrr: number;
  level?: string;
  stars?: number;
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
  /** Best stars per campaign level. */
  levels: Record<string, number>;
}

export const EMPTY_PROGRESS: Progress = {
  hardUnlocked: false, badges: [], best: {}, games: 0, theme: 'pixel', music: false,
  history: [], streak: 0, lastDaily: '', cosmetics: { office: 'default', outfit: 'default' }, levels: {},
};
export const HISTORY_DAYS = 30;
export const HISTORY_MAX = 120;

const TOKEN_DAYS = 30;
const BCRYPT_COST = 10;
let dummyHash: string | null = null;
const dummy = () => (dummyHash ??= bcrypt.hashSync('not-a-real-password', BCRYPT_COST));
const userKey = (u: string) => `user:${u.toLowerCase()}`;
const progKey = (u: string) => `prog:${u.toLowerCase()}`;

export function authConfigured(): boolean {
  return (process.env.AUTH_SECRET ?? '').length >= 32;
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');

export function signToken(username: string, secret: string, now = Date.now()): string {
  const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64(JSON.stringify({ sub: username, iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + TOKEN_DAYS * 86_400 }));
  const sig = b64(createHmac('sha256', secret).update(`${head}.${body}`).digest());
  return `${head}.${body}.${sig}`;
}

/** The username in a valid, unexpired token, or null. */
export function verifyToken(token: string | undefined, secret: string, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const want = createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest();
  const got = Buffer.from(parts[2], 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString()) as { sub?: unknown; exp?: unknown };
    if (typeof p.sub !== 'string' || typeof p.exp !== 'number' || p.exp * 1000 < now) return null;
    return p.sub;
  } catch {
    return null;
  }
}

export function bearer(header: string | string[] | undefined): string | undefined {
  const h = Array.isArray(header) ? header[0] : header;
  return h?.startsWith('Bearer ') ? h.slice(7) : undefined;
}

function creds(raw: unknown): { username: string; password: string } {
  if (!raw || typeof raw !== 'object') throw new HttpError(400, 'Expected a JSON body');
  const b = raw as Record<string, unknown>;
  if (!validNickname(b.username)) throw new HttpError(400, 'Usernames are 3 to 16 letters, numbers or underscores, and must be clean');
  if (typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 72) throw new HttpError(400, 'Passwords are 8 to 72 characters');
  return { username: b.username as string, password: b.password };
}

export interface AuthResult {
  token: string;
  username: string;
  progress: Progress;
  /** Shown once, at sign-up or after a reset. The only way back into the account. */
  recoveryCode?: string;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newRecoveryCode(): string {
  const b = randomBytes(12);
  let out = '';
  for (let i = 0; i < 12; i++) out += CODE_CHARS[b[i] % CODE_CHARS.length] + (i % 4 === 3 && i < 11 ? '-' : '');
  return out;
}
const normCode = (c: unknown) => (typeof c === 'string' ? c.toUpperCase().replace(/[^A-Z0-9]/g, '') : '');

export async function register(kv: KV, raw: unknown, ip: string, secret: string): Promise<AuthResult> {
  const { username, password } = creds(raw);
  if (!(await kv.allow(`rl:reg:${ip}`, 5, 3600))) throw new HttpError(429, 'Too many new accounts from this network. Try again in an hour.');
  const hash = await bcrypt.hash(password, BCRYPT_COST);
  const recoveryCode = newRecoveryCode();
  const recovery = await bcrypt.hash(normCode(recoveryCode), BCRYPT_COST);
  const ok = await kv.setNx(userKey(username), JSON.stringify({ name: username, hash, recovery, created: Date.now() }));
  if (!ok) throw new HttpError(409, 'That username is taken');
  await kv.set(progKey(username), JSON.stringify(EMPTY_PROGRESS));
  return { token: signToken(username, secret), username, progress: { ...EMPTY_PROGRESS }, recoveryCode };
}

/** Reset a forgotten password with the recovery code. Gives a new code. */
export async function recover(kv: KV, raw: unknown, ip: string, secret: string): Promise<AuthResult> {
  const { username, password } = creds(raw);
  const code = normCode((raw as Record<string, unknown>).code);
  if (!(await kv.allow(`rl:recover:${ip}`, 10, 3600))) throw new HttpError(429, 'Too many reset attempts. Try again in an hour.');
  if (!(await kv.allow(`rl:recover:u:${username.toLowerCase()}`, 5, 3600))) throw new HttpError(429, 'Too many reset attempts for this account. Try again in an hour.');
  const rec = await kv.get(userKey(username));
  const user = rec ? (JSON.parse(rec) as { name: string; hash: string; recovery?: string; created: number }) : null;
  const ok = await bcrypt.compare(code, user?.recovery ?? dummy());
  if (!user || !user.recovery || !ok) throw new HttpError(401, 'Wrong username or recovery code');
  const recoveryCode = newRecoveryCode();
  const next = { ...user, hash: await bcrypt.hash(password, BCRYPT_COST), recovery: await bcrypt.hash(normCode(recoveryCode), BCRYPT_COST) };
  await kv.set(userKey(username), JSON.stringify(next));
  return { token: signToken(user.name, secret), username: user.name, progress: await getProgress(kv, user.name), recoveryCode };
}

export async function login(kv: KV, raw: unknown, ip: string, secret: string): Promise<AuthResult> {
  const { username, password } = creds(raw);
  if (!(await kv.allow(`rl:login:${ip}`, 20, 900))) throw new HttpError(429, 'Too many sign-in attempts. Try again in 15 minutes.');
  if (!(await kv.allow(`rl:login:u:${username.toLowerCase()}`, 10, 900))) throw new HttpError(429, 'Too many sign-in attempts for this account. Try again in 15 minutes.');
  const rec = await kv.get(userKey(username));
  const user = rec ? (JSON.parse(rec) as { name: string; hash: string }) : null;
  // Compare against a dummy hash when the user does not exist, so both paths take the same time.
  const ok = await bcrypt.compare(password, user?.hash ?? dummy());
  if (!user || !ok) throw new HttpError(401, 'Wrong username or password');
  return { token: signToken(user.name, secret), username: user.name, progress: await getProgress(kv, user.name) };
}

export async function getProgress(kv: KV, username: string): Promise<Progress> {
  const raw = await kv.get(progKey(username));
  if (!raw) return { ...EMPTY_PROGRESS };
  try {
    return { ...EMPTY_PROGRESS, ...(JSON.parse(raw) as Partial<Progress>) };
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

const BADGE_IDS = new Set(BADGES.map((b) => b.id));

/** Merge what a browser saved into the account. Unlocks and badges only grow,
 * best scores only go up, and the theme and music follow the newest choice. */
export function mergeProgress(cur: Progress, raw: unknown): Progress {
  if (!raw || typeof raw !== 'object') throw new HttpError(400, 'Expected a JSON body');
  const b = raw as Record<string, unknown>;
  const out: Progress = { ...cur, best: { ...cur.best }, badges: [...cur.badges], levels: { ...(cur.levels ?? {}) } };
  if (b.hardUnlocked === true) out.hardUnlocked = true;
  if (Array.isArray(b.badges)) for (const x of b.badges) if (typeof x === 'string' && BADGE_IDS.has(x) && !out.badges.includes(x)) out.badges.push(x);
  if (b.best && typeof b.best === 'object') {
    for (const m of MODE_IDS) {
      const v = (b.best as Record<string, unknown>)[m];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e12) out.best[m] = Math.max(out.best[m] ?? 0, Math.round(v));
    }
  }
  if (typeof b.games === 'number' && Number.isInteger(b.games) && b.games >= 0 && b.games < 1e6) out.games = Math.max(out.games, b.games);
  if (typeof b.theme === 'string' && (THEMES as readonly string[]).includes(b.theme)) out.theme = b.theme as Theme;
  if (typeof b.music === 'boolean') out.music = b.music;
  if (typeof b.streak === 'number' && Number.isInteger(b.streak) && b.streak >= 0 && b.streak < 10_000) out.streak = b.streak;
  if (typeof b.lastDaily === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.lastDaily) && b.lastDaily >= out.lastDaily) out.lastDaily = b.lastDaily;
  if (b.cosmetics && typeof b.cosmetics === 'object') {
    const c = b.cosmetics as Record<string, unknown>;
    out.cosmetics = {
      office: typeof c.office === 'string' && /^[a-z_]{1,20}$/.test(c.office) ? c.office : out.cosmetics.office,
      outfit: typeof c.outfit === 'string' && /^[a-z_]{1,20}$/.test(c.outfit) ? c.outfit : out.cosmetics.outfit,
    };
  }
  if (b.levels && typeof b.levels === 'object') {
    for (const id of LEVEL_IDS) {
      const v = (b.levels as Record<string, unknown>)[id];
      if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 3) out.levels[id] = Math.max(out.levels[id] ?? 0, v);
    }
  }
  if (Array.isArray(b.history)) out.history = mergeHistory(out.history, b.history);
  return out;
}

const KINDS = ['daily', 'practice', 'weekly', 'challenge', 'campaign'];
function cleanEntry(x: unknown): HistoryEntry | null {
  if (!x || typeof x !== 'object') return null;
  const e = x as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : null);
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e12 ? Math.round(v) : null);
  const id = str(e.id, 64), date = str(e.date, 10), seed = str(e.seed, 64), company = str(e.company, 40), outcome = str(e.outcome, 12);
  const payout = num(e.payout), month = num(e.month), peakMrr = num(e.peakMrr);
  if (!id || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !seed || !company || !outcome || payout === null || month === null || peakMrr === null) return null;
  if (!KINDS.includes(e.kind as string) || !(MODE_IDS as string[]).includes(e.mode as string)) return null;
  const entry: HistoryEntry = { id, date, kind: e.kind as HistoryEntry['kind'], mode: e.mode as Mode, seed, company, outcome, payout, month, peakMrr };
  if (typeof e.level === 'string' && LEVEL_IDS.includes(e.level)) entry.level = e.level;
  if (typeof e.stars === 'number' && Number.isInteger(e.stars) && e.stars >= 0 && e.stars <= 3) entry.stars = e.stars;
  return entry;
}

/** Union by id, newest first, only the last 30 days. */
export function mergeHistory(a: HistoryEntry[], incoming: unknown[], today = new Date().toISOString().slice(0, 10)): HistoryEntry[] {
  const cutoff = new Date(Date.parse(`${today}T00:00:00Z`) - HISTORY_DAYS * 86_400_000).toISOString().slice(0, 10);
  const byId = new Map(a.map((e) => [e.id, e]));
  for (const x of incoming.slice(0, HISTORY_MAX)) {
    const e = cleanEntry(x);
    if (e && !byId.has(e.id)) byId.set(e.id, e);
  }
  return [...byId.values()].filter((e) => e.date >= cutoff).sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : x.id < y.id ? 1 : -1)).slice(0, HISTORY_MAX);
}

export async function saveProgress(kv: KV, username: string, raw: unknown): Promise<Progress> {
  const next = mergeProgress(await getProgress(kv, username), raw);
  await kv.set(progKey(username), JSON.stringify(next));
  return next;
}

/** In-memory store for tests. */
export class MemoryKV implements KV {
  m = new Map<string, string>();
  counts = new Map<string, number>();
  async get(k: string) {
    return this.m.get(k) ?? null;
  }
  async setNx(k: string, v: string) {
    if (this.m.has(k)) return false;
    this.m.set(k, v);
    return true;
  }
  async set(k: string, v: string) {
    this.m.set(k, v);
  }
  async allow(bucket: string, limit: number) {
    const n = (this.counts.get(bucket) ?? 0) + 1;
    this.counts.set(bucket, n);
    return n <= limit;
  }
}
