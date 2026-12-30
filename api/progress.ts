import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authConfigured, bearer, getProgress, saveProgress, verifyToken } from '../server/auth';
import { HttpError } from '../server/leaderboard';
import { redisConfigured, upstashStore } from '../server/upstash';
import { jsonBody } from './_util';

// GET: your saved progress. PUT: merge progress from this browser.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'PUT') {
    res.setHeader('allow', 'GET, PUT');
    return res.status(405).json({ error: 'Use GET or PUT' });
  }
  if (!redisConfigured() || !authConfigured()) return res.status(503).json({ error: 'Accounts are not set up yet.' });
  const user = verifyToken(bearer(req.headers.authorization), process.env.AUTH_SECRET as string);
  if (!user) return res.status(401).json({ error: 'Please sign in again' });
  try {
    const store = upstashStore();
    const progress = req.method === 'GET' ? await getProgress(store, user) : await saveProgress(store, user, jsonBody(req));
    return res.status(200).json({ username: user, progress });
  } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
    if (e instanceof SyntaxError) return res.status(400).json({ error: 'Body is not valid JSON' });
    console.error(e);
    return res.status(500).json({ error: 'Something went wrong on the server' });
  }
}
