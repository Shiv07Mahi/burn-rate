import { describe, expect, it } from 'vitest';
import { adminOk, FEEDBACK_CAP, listFeedback, MemoryFeedback, parseFeedback, submitFeedback } from '../server/feedback';

describe('feedback', () => {
  it('keeps a review with its rating and context, newest first', async () => {
    const s = new MemoryFeedback();
    await submitFeedback(s, { type: 'bug', message: 'Chart is blank', page: 'play', mode: 'medium', theme: 'pixel', month: 4 }, '1.1.1.1');
    await submitFeedback(s, { type: 'review', message: 'Love it', rating: 5, contact: '@me' }, '1.1.1.1');
    const items = await listFeedback(s);
    expect(items[0]).toMatchObject({ type: 'review', rating: 5, contact: '@me' });
    expect(items[1]).toMatchObject({ type: 'bug', page: 'play', mode: 'medium', theme: 'pixel', month: 4 });
  });

  it('rejects empty, oversized ratings, bots and floods', async () => {
    expect(() => parseFeedback({ type: 'bug', message: ' ' })).toThrow();
    expect(() => parseFeedback({ type: 'other', message: 'hello there' })).toThrow();
    expect(() => parseFeedback({ type: 'review', message: 'ok ok', rating: 9 })).toThrow();
    expect(() => parseFeedback({ type: 'bug', message: 'hello there', website: 'spam.example' })).toThrow();
    expect(parseFeedback({ type: 'bug', message: 'x'.repeat(5000), page: 'nope' }).message.length).toBe(2000);
    const s = new MemoryFeedback();
    for (let i = 0; i < 5; i++) await submitFeedback(s, { type: 'bug', message: `bug ${i}` }, '2.2.2.2');
    await expect(submitFeedback(s, { type: 'bug', message: 'one more' }, '2.2.2.2')).rejects.toMatchObject({ status: 429 });
    await s.push('x', FEEDBACK_CAP);
    expect(s.rows.length).toBeLessThanOrEqual(FEEDBACK_CAP);
  });

  it('only opens the inbox with the right key', () => {
    const key = 'a-long-admin-key-123';
    expect(adminOk(key, key)).toBe(true);
    expect(adminOk('wrong-key-wrong-key!', key)).toBe(false);
    expect(adminOk(undefined, key)).toBe(false);
    expect(adminOk('short', 'short')).toBe(false);
  });
});
