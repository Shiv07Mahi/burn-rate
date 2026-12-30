// Optional accounts: a username and a password, nothing else. Passwords are
// hashed with bcrypt. Sessions are signed tokens (HS256) made with the
// AUTH_SECRET environment variable, which only lives in Vercel.
import { createHmac, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { BADGES, MODE_IDS, type Mode } from '../src/engine';
import { HttpError, validNickname } from './leaderboard';

export interface KV {
  get(key: string): Promise<string | null>;
  setNx(key: string, value: string): Promise<boolean>;
  set(key: string, value: string): Promise<void>;
  allow(bucket: string, limit: number, windowSeconds: number): Promise<boolean>;
}

export interface Progress {
  hardUnlocked: boolean;
  badges: string[];
  best: Partial<Record<Mode, number>>;
  games: number;
  theme: 'pixel' | 'future';
  music: boolean;
}

export const EMPTY_PROGRESS: Progress = { hardUnlocked: false, badges: [], best: {}, games: 0, theme: 'pixel', music: false };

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
}

export async function register(kv: KV, raw: unknown, ip: string, secret: string): Promise<AuthResult> {
  const { username, password } = creds(raw);
  if (!(await kv.allow(`rl:reg:${ip}`, 5, 3600))) throw new HttpError(429, 'Too many new accounts from this network. Try again in an hour.');
  const hash = await bcrypt.hash(password, BCRYPT_COST);
  const ok = await kv.setNx(userKey(username), JSON.stringify({ name: username, hash, created: Date.now() }));
  if (!ok) throw new HttpError(409, 'That username is taken');
  await kv.set(progKey(username), JSON.stringify(EMPTY_PROGRESS));
  return { token: signToken(username, secret), username, progress: { ...EMPTY_PROGRESS } };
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
  const out: Progress = { ...cur, best: { ...cur.best }, badges: [...cur.badges] };
  if (b.hardUnlocked === true) out.hardUnlocked = true;
  if (Array.isArray(b.badges)) for (const x of b.badges) if (typeof x === 'string' && BADGE_IDS.has(x) && !out.badges.includes(x)) out.badges.push(x);
  if (b.best && typeof b.best === 'object') {
    for (const m of MODE_IDS) {
      const v = (b.best as Record<string, unknown>)[m];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e12) out.best[m] = Math.max(out.best[m] ?? 0, Math.round(v));
    }
  }
  if (typeof b.games === 'number' && Number.isInteger(b.games) && b.games >= 0 && b.games < 1e6) out.games = Math.max(out.games, b.games);
  if (b.theme === 'pixel' || b.theme === 'future') out.theme = b.theme;
  if (typeof b.music === 'boolean') out.music = b.music;
  return out;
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
