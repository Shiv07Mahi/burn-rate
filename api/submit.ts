import type { VercelRequest, VercelResponse } from '@vercel/node';
import { HttpError, submit } from '../server/leaderboard';
import { redisConfigured, upstashStore } from '../server/upstash';
import { authConfigured, bearer, verifyToken } from '../server/auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('allow', 'POST');
    return res.status(405).json({ error: 'Use POST' });
  }
  if (!redisConfigured()) return res.status(503).json({ error: 'The leaderboard is not set up yet. Add the Upstash Redis integration in Vercel.' });
  const fwd = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const user = authConfigured() ? verifyToken(bearer(req.headers.authorization), process.env.AUTH_SECRET as string) : null;
    if (user && body && typeof body === 'object') (body as Record<string, unknown>).nickname = user;
    const result = await submit(upstashStore(), body, ip, new Date(), user ?? undefined);
    return res.status(200).json(result);
  } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
    if (e instanceof SyntaxError) return res.status(400).json({ error: 'Body is not valid JSON' });
    console.error(e);
    return res.status(500).json({ error: 'Something went wrong on the server' });
  }
}
