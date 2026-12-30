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

import { mergeHistory, recover } from '../server/auth';

describe('recovery and history', () => {
  it('resets a password with the recovery code and gives a new one', async () => {
    const kv = new MemoryKV();
    const r = await register(kv, { username: 'forgetful', password: 'first password' }, '1.1.1.1', SECRET);
    expect(r.recoveryCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    await expect(recover(kv, { username: 'forgetful', password: 'new password', code: 'AAAA-BBBB-CCCC' }, '1.1.1.1', SECRET)).rejects.toMatchObject({ status: 401 });
    const ok = await recover(kv, { username: 'forgetful', password: 'new password', code: r.recoveryCode!.toLowerCase() }, '1.1.1.1', SECRET);
    expect(ok.recoveryCode).not.toBe(r.recoveryCode);
    await expect(login(kv, { username: 'forgetful', password: 'new password' }, '1.1.1.1', SECRET)).resolves.toMatchObject({ username: 'forgetful' });
    await expect(login(kv, { username: 'forgetful', password: 'first password' }, '1.1.1.1', SECRET)).rejects.toMatchObject({ status: 401 });
  }, 20_000);

  it('keeps 30 days of clean history entries', () => {
    const e = (id: string, date: string) => ({ id, date, kind: 'daily', mode: 'medium', seed: 'burnrate-x', company: 'KiteFlow', outcome: 'dead', payout: 0, month: 9, peakMrr: 4000 });
    const out = mergeHistory([], [e('a', '2027-03-01'), e('b', '2027-01-01'), { id: 'bad' }, e('a', '2027-03-01')], '2027-03-10');
    expect(out.map((x) => x.id)).toEqual(['a']);
  });
});
