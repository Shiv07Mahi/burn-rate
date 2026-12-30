import { describe, expect, it } from 'vitest';
import { EMPTY_PROGRESS, login, MemoryKV, mergeProgress, register, signToken, verifyToken } from '../server/auth';

const SECRET = 'test-secret-that-is-at-least-32-characters-long';

describe('accounts', () => {
  it('registers, rejects a taken name and signs in', async () => {
    const kv = new MemoryKV();
    const r = await register(kv, { username: 'shiv_test', password: 'correct horse' }, '1.1.1.1', SECRET);
    expect(verifyToken(r.token, SECRET)).toBe('shiv_test');
    await expect(register(kv, { username: 'Shiv_Test', password: 'another one' }, '1.1.1.1', SECRET)).rejects.toMatchObject({ status: 409 });
    await expect(login(kv, { username: 'shiv_test', password: 'wrong pass' }, '1.1.1.1', SECRET)).rejects.toMatchObject({ status: 401 });
    await expect(login(kv, { username: 'nobody_here', password: 'whatever1' }, '1.1.1.1', SECRET)).rejects.toMatchObject({ status: 401 });
    const ok = await login(kv, { username: 'shiv_test', password: 'correct horse' }, '1.1.1.1', SECRET);
    expect(ok.username).toBe('shiv_test');
    // The password itself is never stored.
    expect([...kv.m.values()].join()).not.toContain('correct horse');
  }, 20_000);

  it('rejects short passwords, tampered tokens and expired tokens', async () => {
    const kv = new MemoryKV();
    await expect(register(kv, { username: 'abc', password: 'short' }, '1.1.1.1', SECRET)).rejects.toMatchObject({ status: 400 });
    const t = signToken('abc', SECRET, Date.now());
    expect(verifyToken(t, 'another-secret-another-secret-another', Date.now())).toBeNull();
    expect(verifyToken(t.slice(0, -2) + 'xx', SECRET)).toBeNull();
    expect(verifyToken(t, SECRET, Date.now() + 31 * 86_400_000)).toBeNull();
  });

  it('merges progress so it only grows', () => {
    const cur = { ...EMPTY_PROGRESS, hardUnlocked: true, badges: ['survivor'], best: { medium: 500 } };
    const next = mergeProgress(cur, { hardUnlocked: false, badges: ['survivor', 'made_up_badge'], best: { medium: 100, easy: 900 }, theme: 'future' });
    expect(next.hardUnlocked).toBe(true);
    expect(next.badges).toEqual(['survivor']);
    expect(next.best).toEqual({ medium: 500, easy: 900 });
    expect(next.theme).toBe('future');
  });
});
