import type { VercelRequest } from '@vercel/node';

export function clientIp(req: VercelRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  return (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
}

export function jsonBody(req: VercelRequest): unknown {
  return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
}
