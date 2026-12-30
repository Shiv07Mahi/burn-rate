// Shared bits for the API: errors with an HTTP status, and name rules.
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const NICK = /^[A-Za-z0-9_]{3,16}$/;
const BLOCKLIST = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'bitch', 'whore', 'slut', 'retard', 'porn', 'penis', 'vagina', 'admin', 'claude', 'anthropic'];

export function validNickname(n: unknown): n is string {
  if (typeof n !== 'string' || !NICK.test(n)) return false;
  const low = n.toLowerCase().replace(/_/g, '');
  return !BLOCKLIST.some((b) => low.includes(b));
}
