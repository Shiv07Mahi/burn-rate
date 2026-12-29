import type { VercelRequest, VercelResponse } from '@vercel/node';
import { HttpError, leaderboard } from '../server/leaderboard';
import { redisConfigured, upstashStore } from '../server/upstash';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('allow', 'GET');
    return res.status(405).json({ error: 'Use GET' });
  }
  if (!redisConfigured()) return res.status(503).json({ error: 'The leaderboard is not set up yet.' });
  try {
    const result = await leaderboard(upstashStore(), req.query.date, req.query.device);
    res.setHeader('cache-control', 'public, s-maxage=10, stale-while-revalidate=30');
    return res.status(200).json(result);
  } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
    console.error(e);
    return res.status(500).json({ error: 'Something went wrong on the server' });
  }
}
