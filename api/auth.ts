import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authConfigured, login, recover, register } from '../server/auth';
import { HttpError } from '../server/http';
import { redisConfigured, upstashStore } from '../server/upstash';
import { clientIp, jsonBody } from './_util';

// POST { action: 'register' | 'login' | 'recover', username, password, code? }
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('allow', 'POST');
    return res.status(405).json({ error: 'Use POST' });
  }
  if (!redisConfigured() || !authConfigured()) return res.status(503).json({ error: 'Accounts are not set up yet. You can still play as a guest.' });
  try {
    const body = jsonBody(req) as Record<string, unknown> | null;
    const secret = process.env.AUTH_SECRET as string;
    const fn = body?.action === 'register' ? register : body?.action === 'login' ? login : body?.action === 'recover' ? recover : null;
    if (!fn) throw new HttpError(400, 'action must be register, login or recover');
    return res.status(200).json(await fn(upstashStore(), body, clientIp(req), secret));
  } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
    if (e instanceof SyntaxError) return res.status(400).json({ error: 'Body is not valid JSON' });
    console.error(e);
    return res.status(500).json({ error: 'Something went wrong on the server' });
  }
}
