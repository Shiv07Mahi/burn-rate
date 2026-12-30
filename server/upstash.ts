// Redis store backed by Upstash, used only for optional accounts. Credentials
// come only from environment variables set by the Upstash integration in
// Vercel. Nothing is hard-coded.
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import type { KV } from './auth';
import type { FeedbackStore } from './feedback';

let cached: KV | null = null;

export function redisConfigured(): boolean {
  return !!(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) && !!(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN);
}

export function upstashStore(): KV {
  if (cached) return cached;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Redis is not configured');
  const redis = new Redis({ url, token, automaticDeserialization: false });
  const limiters = new Map<string, Ratelimit>();
  const limiter = (limit: number, windowSeconds: number) => {
    const k = `${limit}/${windowSeconds}`;
    let l = limiters.get(k);
    if (!l) {
      l = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`), prefix: 'burnrate:rl' });
      limiters.set(k, l);
    }
    return l;
  };
  cached = {
    async get(key) {
      const v = await redis.get(key);
      return v === null || v === undefined ? null : typeof v === 'string' ? v : JSON.stringify(v);
    },
    async setNx(key, value) {
      return (await redis.set(key, value, { nx: true })) === 'OK';
    },
    async set(key, value) {
      await redis.set(key, value);
    },
    async allow(bucket, limit, windowSeconds) {
      const r = await limiter(limit, windowSeconds).limit(bucket);
      return r.success;
    },
  };
  return cached;
}

let cachedFeedback: FeedbackStore | null = null;
const FEEDBACK_KEY = 'burnrate:feedback';

export function upstashFeedback(): FeedbackStore {
  if (cachedFeedback) return cachedFeedback;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Redis is not configured');
  const redis = new Redis({ url, token, automaticDeserialization: false });
  const kv = upstashStore();
  cachedFeedback = {
    async push(value, cap) {
      await redis.lpush(FEEDBACK_KEY, value);
      await redis.ltrim(FEEDBACK_KEY, 0, cap - 1);
    },
    async list(count) {
      const rows = await redis.lrange(FEEDBACK_KEY, 0, count - 1);
      return rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r)));
    },
    allow: (bucket, limit, windowSeconds) => kv.allow(bucket, limit, windowSeconds),
  };
  return cachedFeedback;
}
