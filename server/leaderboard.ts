// Leaderboard logic, independent of Redis so it can be tested with an
// in-memory store. The server never trusts a score from the client: it
// replays the seed and decision list with the same engine.
import { dailyConfig, dailySeed, finalize, IllegalDecision, MODE_IDS, playGame, seedDate, type Decision, type Mode, type MoveId, MOVE_IDS } from '../src/engine';

export interface ScoreEntry {
  member: string;
  score: number;
}

export interface Store {
  /** Add only if the member is not there yet. Returns true if added. */
  zaddNx(key: string, score: number, member: string): Promise<boolean>;
  zrevrank(key: string, member: string): Promise<number | null>;
  zcard(key: string): Promise<number>;
  zrevrange(key: string, start: number, stop: number): Promise<ScoreEntry[]>;
  hset(key: string, field: string, value: string): Promise<void>;
  hmget(key: string, fields: string[]): Promise<Array<string | null>>;
  expire(key: string, seconds: number): Promise<void>;
  /** True if this request is allowed under the limit. */
  allow(bucket: string, limit: number, windowSeconds: number): Promise<boolean>;
}

export const TTL_SECONDS = 90 * 24 * 3600;
export const TOP_N = 50;
const NICK = /^[A-Za-z0-9_]{3,16}$/;
const BLOCKLIST = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'bitch', 'whore', 'slut', 'retard', 'porn', 'penis', 'vagina', 'admin', 'claude', 'anthropic'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Medium keeps the original key names, so boards from before modes still count.
export const lbKey = (date: string, mode: Mode = 'medium') => (mode === 'medium' ? `lb:${date}` : `lb:${mode}:${date}`);
export const metaKey = (date: string, mode: Mode = 'medium') => (mode === 'medium' ? `lbmeta:${date}` : `lbmeta:${mode}:${date}`);
const asMode = (m: unknown): Mode => {
  if (m === undefined || m === null || m === '') return 'medium';
  if (typeof m !== 'string' || !(MODE_IDS as string[]).includes(m)) throw new HttpError(400, 'Bad mode');
  return m as Mode;
};

export interface Meta {
  nickname: string;
  outcome: string;
  payout: number;
  month: number;
  peakMrr: number;
}

export interface SubmitBody {
  seed: string;
  mode: Mode;
  username?: string;
  decisions: Decision[];
  nickname: string;
  deviceId: string;
}

export function validNickname(n: unknown): n is string {
  if (typeof n !== 'string' || !NICK.test(n)) return false;
  const low = n.toLowerCase().replace(/_/g, '');
  return !BLOCKLIST.some((b) => low.includes(b));
}

export function parseBody(raw: unknown): SubmitBody {
  if (!raw || typeof raw !== 'object') throw new HttpError(400, 'Expected a JSON body');
  const b = raw as Record<string, unknown>;
  if (typeof b.seed !== 'string' || b.seed.length > 40) throw new HttpError(400, 'Bad seed');
  if (!validNickname(b.nickname)) throw new HttpError(400, 'Nicknames are 3 to 16 letters, numbers or underscores, and must be clean');
  if (typeof b.deviceId !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(b.deviceId)) throw new HttpError(400, 'Bad device id');
  if (!Array.isArray(b.decisions) || b.decisions.length === 0 || b.decisions.length > 36) throw new HttpError(400, 'Bad decision list');
  const decisions: Decision[] = b.decisions.map((d: unknown) => {
    if (!d || typeof d !== 'object') throw new HttpError(400, 'Bad decision');
    const x = d as Record<string, unknown>;
    if (!Array.isArray(x.moves) || x.moves.length > 2 || !x.moves.every((m) => typeof m === 'string' && (MOVE_IDS as string[]).includes(m))) throw new HttpError(400, 'Bad moves');
    const out: Decision = { moves: x.moves as MoveId[] };
    if (x.event !== undefined && x.event !== null) {
      if (x.event !== 'A' && x.event !== 'B') throw new HttpError(400, 'Bad event choice');
      out.event = x.event;
    }
    if (x.sheet !== undefined && x.sheet !== null) {
      if (typeof x.sheet !== 'number' || !Number.isInteger(x.sheet) || x.sheet < -1 || x.sheet > 2) throw new HttpError(400, 'Bad term sheet choice');
      out.sheet = x.sheet;
    }
    if (x.ask !== undefined && x.ask !== null) {
      if (typeof x.ask !== 'number' || !Number.isFinite(x.ask) || x.ask <= 0 || x.ask > 1e12) throw new HttpError(400, 'Bad valuation ask');
      out.ask = x.ask;
    }
    if (x.exit !== undefined && x.exit !== null) {
      if (typeof x.exit !== 'boolean') throw new HttpError(400, 'Bad exit choice');
      out.exit = x.exit;
    }
    return out;
  });
  return { seed: b.seed, mode: asMode(b.mode), decisions, nickname: b.nickname as string, deviceId: b.deviceId };
}

const isoDay = (now: Date, offsetDays = 0) => new Date(now.getTime() + offsetDays * 86_400_000).toISOString().slice(0, 10);

export interface SubmitResult {
  ok: true;
  rank: number;
  total: number;
  percentile: number;
  alreadySubmitted: boolean;
  outcome: string;
  payout: number;
}

export async function submit(store: Store, raw: unknown, ip: string, now: Date = new Date(), username?: string): Promise<SubmitResult> {
  const body = parseBody(raw);
  // A signed-in player ranks once per account, not once per device.
  const member = username ? `u:${username}` : body.deviceId;
  if (!(await store.allow(`rl:dev:${body.deviceId}`, 10, 3600))) throw new HttpError(429, 'Too many submits from this device. Try again in an hour.');
  if (!(await store.allow(`rl:ip:${ip}`, 30, 3600))) throw new HttpError(429, 'Too many submits from this network. Try again in an hour.');

  const date = seedDate(body.seed);
  // Today in UTC, or yesterday for runs that finish just after midnight.
  if (!date || (body.seed !== dailySeed(isoDay(now)) && body.seed !== dailySeed(isoDay(now, -1)))) {
    throw new HttpError(400, 'Only today\'s daily company can be ranked');
  }

  let played;
  try {
    played = playGame(body.seed, body.decisions, dailyConfig(body.mode, date));
  } catch (e) {
    if (e instanceof IllegalDecision) throw new HttpError(422, `Replay rejected: ${e.message}`);
    throw e;
  }
  if (!played.final.over) throw new HttpError(422, 'Replay rejected: the game is not finished');
  const r = finalize(played.final);

  const key = lbKey(date, body.mode);
  const mk = metaKey(date, body.mode);
  const added = await store.zaddNx(key, r.rankScore, member);
  if (added) {
    const meta: Meta = {
      nickname: body.nickname,
      outcome: r.outcome,
      payout: Math.round(r.founderPayout),
      month: r.deathMonth ?? r.monthsSurvived,
      peakMrr: Math.round(r.peakMrr),
    };
    await store.hset(mk, member, JSON.stringify(meta));
    await store.expire(key, TTL_SECONDS);
    await store.expire(mk, TTL_SECONDS);
  }
  const { rank, total, percentile } = await rankOf(store, key, member);
  return { ok: true, rank: rank ?? 0, total, percentile, alreadySubmitted: !added, outcome: r.outcome, payout: Math.round(r.founderPayout) };
}

async function rankOf(store: Store, key: string, member: string) {
  const [r, total] = await Promise.all([store.zrevrank(key, member), store.zcard(key)]);
  if (r === null) return { rank: null, total, percentile: 0 };
  const rank = r + 1;
  return { rank, total, percentile: total > 0 ? ((total - rank) / total) * 100 : 0 };
}

export interface LeaderboardResult {
  date: string;
  mode: Mode;
  total: number;
  top: Array<Meta & { rank: number; you?: boolean }>;
  you: { rank: number; percentile: number } | null;
}

export async function leaderboard(store: Store, date: unknown, device: unknown, modeRaw?: unknown, username?: string): Promise<LeaderboardResult> {
  if (typeof date !== 'string' || !DATE.test(date)) throw new HttpError(400, 'date must be YYYY-MM-DD');
  const mode = asMode(modeRaw);
  const key = lbKey(date, mode);
  const top = await store.zrevrange(key, 0, TOP_N - 1);
  const metas = top.length ? await store.hmget(metaKey(date, mode), top.map((t) => t.member)) : [];
  const dev = username ? `u:${username}` : typeof device === 'string' ? device : '';
  const rows = top.map((t, i) => {
    const m = parseMeta(metas[i]);
    return { ...m, rank: i + 1, you: t.member === dev || undefined };
  });
  const me = dev ? await rankOf(store, key, dev) : null;
  return {
    date,
    mode,
    total: await store.zcard(key),
    top: rows,
    you: me && me.rank ? { rank: me.rank, percentile: me.percentile } : null,
  };
}

function parseMeta(raw: unknown): Meta {
  const fallback: Meta = { nickname: 'anonymous', outcome: 'dead', payout: 0, month: 0, peakMrr: 0 };
  if (!raw) return fallback;
  if (typeof raw === 'object') return { ...fallback, ...(raw as Meta) };
  try {
    return { ...fallback, ...(JSON.parse(String(raw)) as Meta) };
  } catch {
    return fallback;
  }
}

/** In-memory store for tests and local development without Redis. */
export class MemoryStore implements Store {
  z = new Map<string, Map<string, number>>();
  h = new Map<string, Map<string, string>>();
  counts = new Map<string, number>();
  async zaddNx(key: string, score: number, member: string) {
    const m = this.z.get(key) ?? new Map<string, number>();
    this.z.set(key, m);
    if (m.has(member)) return false;
    m.set(member, score);
    return true;
  }
  private sorted(key: string) {
    return [...(this.z.get(key) ?? new Map()).entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1));
  }
  async zrevrank(key: string, member: string) {
    const i = this.sorted(key).findIndex(([m]) => m === member);
    return i < 0 ? null : i;
  }
  async zcard(key: string) {
    return this.z.get(key)?.size ?? 0;
  }
  async zrevrange(key: string, start: number, stop: number) {
    return this.sorted(key).slice(start, stop + 1).map(([member, score]) => ({ member, score }));
  }
  async hset(key: string, field: string, value: string) {
    const m = this.h.get(key) ?? new Map<string, string>();
    m.set(field, value);
    this.h.set(key, m);
  }
  async hmget(key: string, fields: string[]) {
    const m = this.h.get(key);
    return fields.map((f) => m?.get(f) ?? null);
  }
  async expire() {}
  async allow(bucket: string, limit: number) {
    const n = (this.counts.get(bucket) ?? 0) + 1;
    this.counts.set(bucket, n);
    return n <= limit;
  }
}
