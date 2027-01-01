// Bug reports and reviews from players. Stored in the same Upstash Redis as
// accounts, newest first, capped so the free tier never fills up. Reading them
// needs FEEDBACK_ADMIN_KEY, which only lives in Vercel.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { HttpError } from './http';

export interface FeedbackStore {
  push(value: string, cap: number): Promise<void>;
  list(count: number): Promise<string[]>;
  allow(bucket: string, limit: number, windowSeconds: number): Promise<boolean>;
}

export type FeedbackType = 'bug' | 'review';

export interface Feedback {
  id: string;
  at: string;
  type: FeedbackType;
  message: string;
  rating?: number;
  contact?: string;
  page?: string;
  mode?: string;
  theme?: string;
  month?: number;
  ua?: string;
}

export const FEEDBACK_CAP = 2000;
export const MESSAGE_MAX = 2000;
const PAGES = ['home', 'play', 'campaign', 'history', 'engine', 'mechanics', 'guide', 'about', 'expert'];
const MODES = ['easy', 'medium', 'hard', 'brutal'];
const THEMES = ['pixel', 'future', 'terminal'];

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max) : '';
const pick = (v: unknown, allowed: string[]) => (typeof v === 'string' && allowed.includes(v) ? v : undefined);

/** Checks and tidies what a player sent. Throws a 400 with a plain reason. */
export function parseFeedback(raw: unknown, now = new Date(), ua?: string): Feedback {
  if (!raw || typeof raw !== 'object') throw new HttpError(400, 'Nothing was sent');
  const r = raw as Record<string, unknown>;
  // A hidden field that people never see. Bots fill it in.
  if (clean(r.website, 200)) throw new HttpError(400, 'Could not send that');
  const type = r.type === 'bug' || r.type === 'review' ? r.type : null;
  if (!type) throw new HttpError(400, 'Pick bug or review');
  const message = clean(r.message, MESSAGE_MAX);
  if (message.length < 3) throw new HttpError(400, 'Write a few words first');
  const out: Feedback = { id: randomBytes(6).toString('hex'), at: now.toISOString(), type, message };
  if (type === 'review' && r.rating !== undefined && r.rating !== null) {
    const n = Number(r.rating);
    if (!Number.isInteger(n) || n < 1 || n > 5) throw new HttpError(400, 'Rating is 1 to 5 stars');
    out.rating = n;
  }
  const contact = clean(r.contact, 120);
  if (contact) out.contact = contact;
  const page = pick(r.page, PAGES);
  if (page) out.page = page;
  const mode = pick(r.mode, MODES);
  if (mode) out.mode = mode;
  const theme = pick(r.theme, THEMES);
  if (theme) out.theme = theme;
  const month = Number(r.month);
  if (Number.isInteger(month) && month >= 1 && month <= 36) out.month = month;
  const agent = clean(ua, 160);
  if (agent) out.ua = agent;
  return out;
}

/** Saves one message, with limits per person and per day to keep spam out. */
export async function submitFeedback(store: FeedbackStore, raw: unknown, ip: string, ua?: string): Promise<Feedback> {
  if (!(await store.allow(`fb:ip:${ip}`, 5, 3600))) throw new HttpError(429, 'Thanks! You have sent a lot in the last hour. Try again later.');
  if (!(await store.allow('fb:all', 300, 86400))) throw new HttpError(429, 'Feedback is full for today. Try again tomorrow.');
  const fb = parseFeedback(raw, new Date(), ua);
  await store.push(JSON.stringify(fb), FEEDBACK_CAP);
  return fb;
}

export function adminConfigured(): boolean {
  return (process.env.FEEDBACK_ADMIN_KEY ?? '').length >= 16;
}

export function adminOk(given: string | string[] | undefined, key = process.env.FEEDBACK_ADMIN_KEY ?? ''): boolean {
  const g = Array.isArray(given) ? given[0] : given;
  if (!g || key.length < 16) return false;
  const a = Buffer.from(g);
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function listFeedback(store: FeedbackStore, count = 500): Promise<Feedback[]> {
  const rows = await store.list(Math.min(Math.max(count, 1), FEEDBACK_CAP));
  const out: Feedback[] = [];
  for (const r of rows) {
    try {
      out.push(JSON.parse(r) as Feedback);
    } catch {
      /* skip anything unreadable */
    }
  }
  return out;
}

/** In-memory store for tests. */
export class MemoryFeedback implements FeedbackStore {
  rows: string[] = [];
  hits = new Map<string, number>();
  async push(value: string, cap: number) {
    this.rows.unshift(value);
    this.rows = this.rows.slice(0, cap);
  }
  async list(count: number) {
    return this.rows.slice(0, count);
  }
  async allow(bucket: string, limit: number) {
    const n = (this.hits.get(bucket) ?? 0) + 1;
    this.hits.set(bucket, n);
    return n <= limit;
  }
}
