import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminConfigured, adminOk, listFeedback, submitFeedback } from '../server/feedback';
import { HttpError } from '../server/http';
import { redisConfigured, upstashFeedback } from '../server/upstash';
import { clientIp, jsonBody } from './_util';

// POST: a player sends a bug report or a review.
// GET: the owner reads them, with the x-admin-key header set to FEEDBACK_ADMIN_KEY.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('allow', 'GET, POST');
    return res.status(405).json({ error: 'Use GET or POST' });
  }
  if (!redisConfigured()) return res.status(503).json({ error: 'Feedback is not set up yet.' });
  try {
    const store = upstashFeedback();
    if (req.method === 'POST') {
      const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined;
      const fb = await submitFeedback(store, jsonBody(req), clientIp(req), ua);
      return res.status(201).json({ ok: true, id: fb.id });
    }
    if (!adminConfigured()) return res.status(503).json({ error: 'Add FEEDBACK_ADMIN_KEY in Vercel to read feedback.' });
    if (!adminOk(req.headers['x-admin-key'])) {
      await new Promise((r) => setTimeout(r, 400));
      return res.status(401).json({ error: 'Wrong key' });
    }
    return res.status(200).json({ items: await listFeedback(store) });
  } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
    if (e instanceof SyntaxError) return res.status(400).json({ error: 'Body is not valid JSON' });
    console.error(e);
    return res.status(500).json({ error: 'Something went wrong on the server' });
  }
}
