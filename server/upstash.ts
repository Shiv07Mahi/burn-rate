// Redis store backed by Upstash. Credentials come only from environment
// variables set by the Upstash integration in Vercel. Nothing is hard-coded.
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import type { ScoreEntry, Store } from './leaderboard';
import type { KV } from './auth';

let cached: (Store & KV) | null = null;

export function redisConfigured(): boolean {
  return !!(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) && !!(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN);
}

export function upstashStore(): Store & KV {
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
    async zaddNx(key, score, member) {
      const n = await redis.zadd(key, { nx: true }, { score, member });
      return n === 1;
    },
    async zrevrank(key, member) {
      const r = await redis.zrevrank(key, member);
      return r === null || r === undefined ? null : Number(r);
    },
    async zcard(key) {
      return Number(await redis.zcard(key));
    },
    async zrevrange(key, start, stop) {
      const raw = (await redis.zrange(key, start, stop, { rev: true, withScores: true })) as Array<string | number>;
      const out: ScoreEntry[] = [];
      for (let i = 0; i + 1 < raw.length; i += 2) out.push({ member: String(raw[i]), score: Number(raw[i + 1]) });
      return out;
    },
    async hset(key, field, value) {
      await redis.hset(key, { [field]: value });
    },
    async hmget(key, fields) {
      const res = (await redis.hmget(key, ...fields)) as Record<string, unknown> | null;
      return fields.map((f) => {
        const v = res?.[f];
        return v === null || v === undefined ? null : typeof v === 'string' ? v : JSON.stringify(v);
      });
    },
    async expire(key, seconds) {
      await redis.expire(key, seconds);
    },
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
