import type { VercelRequest, VercelResponse } from '@vercel/node';
import { HttpError, leaderboard } from '../server/leaderboard';
import { redisConfigured, upstashStore } from '../server/upstash';
import { authConfigured, bearer, verifyToken } from '../server/auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('allow', 'GET');
    return res.status(405).json({ error: 'Use GET' });
  }
  if (!redisConfigured()) return res.status(503).json({ error: 'The leaderboard is not set up yet.' });
  try {
    const user = authConfigured() ? verifyToken(bearer(req.headers.authorization), process.env.AUTH_SECRET as string) : null;
    const result = await leaderboard(upstashStore(), req.query.date, req.query.device, req.query.mode, user ?? undefined);
    res.setHeader('cache-control', 'private, max-age=10');
    return res.status(200).json(result);
  } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
    console.error(e);
    return res.status(500).json({ error: 'Something went wrong on the server' });
  }
}
