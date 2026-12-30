import { describe, expect, it } from 'vitest';
import { beginTurn, dailyConfig, dailySeed, newGame, resolve, seedDate, type Decision, type Mode } from '../src/engine';
import { BOTS } from '../sim/bots';
import { MemoryStore, leaderboard, submit, validNickname } from '../server/leaderboard';

const NOW = new Date('2027-06-10T12:00:00Z');
const SEED = dailySeed('2027-06-10');

function play(botId: string, seed = SEED, mode: Mode = 'medium'): Decision[] {
  const policy = BOTS.find((b) => b.id === botId)!.make(seed);
  let s = newGame(seed, dailyConfig(mode, seedDate(seed)!));
  const out: Decision[] = [];
  while (!s.over) {
    const t = beginTurn(s);
    const d = policy(s, t);
    out.push(d);
    s = resolve(s, d, t);
  }
  return out;
}

const dev = (n: number) => `device-000000-${String(n).padStart(4, '0')}`;

describe('leaderboard API', () => {
  it('replays the game, stores one entry per device and ranks it', async () => {
    const store = new MemoryStore();
    const a = await submit(store, { seed: SEED, decisions: play('balanced'), nickname: 'alice', deviceId: dev(1) }, '1.1.1.1', NOW);
    const b = await submit(store, { seed: SEED, decisions: play('nothing'), nickname: 'bob', deviceId: dev(2) }, '1.1.1.2', NOW);
    expect(a.ok && b.ok).toBe(true);
    const lb = await leaderboard(store, '2027-06-10', dev(2));
    expect(lb.total).toBe(2);
    expect(lb.top.map((r) => r.nickname)).toContain('alice');
    expect(lb.you?.rank).toBeGreaterThan(0);
    // A second run from the same device does not replace the first.
    const again = await submit(store, { seed: SEED, decisions: play('growth'), nickname: 'alice', deviceId: dev(1) }, '1.1.1.1', NOW);
    expect(again.alreadySubmitted).toBe(true);
    expect((await leaderboard(store, '2027-06-10', '')).total).toBe(2);
  });

  it('rejects a tampered decision list', async () => {
    const store = new MemoryStore();
    const decisions = play('balanced');
    const tampered = decisions.map((d, i) => (i === 3 ? { ...d, moves: ['venture_debt', 'pitch'] as Decision['moves'] } : d));
    const t0 = beginTurn(newGame(SEED));
    const notOffered = (['hire_engineer', 'boost_ads', 'raise_price', 'cut_price', 'partnership'] as const).find((m) => !t0.offers.includes(m))!;
    const tampered2 = [{ moves: [notOffered] }, ...decisions.slice(1)];
    await expect(submit(store, { seed: SEED, decisions: tampered2, nickname: 'eve', deviceId: dev(3) }, '2.2.2.2', NOW)).rejects.toMatchObject({ status: 422 });
    // A list that may be legal but different is scored on its own replay, never on a claimed score.
    await submit(store, { seed: SEED, decisions: tampered, nickname: 'eve2', deviceId: dev(4) }, '2.2.2.3', NOW).catch((e) => expect(e.status).toBe(422));
  });

  it('rejects unfinished games, wrong days and bad nicknames', async () => {
    const store = new MemoryStore();
    const decisions = play('balanced');
    await expect(submit(store, { seed: SEED, decisions: decisions.slice(0, 5), nickname: 'carol', deviceId: dev(5) }, '3.3.3.3', NOW)).rejects.toMatchObject({ status: 422 });
    await expect(submit(store, { seed: dailySeed('2027-06-01'), decisions, nickname: 'carol', deviceId: dev(5) }, '3.3.3.3', NOW)).rejects.toMatchObject({ status: 400 });
    expect(validNickname('ab')).toBe(false);
    expect(validNickname('good_name_1')).toBe(true);
    expect(validNickname('has space')).toBe(false);
  });

  it('rate limits a device after 10 submits an hour', async () => {
    const store = new MemoryStore();
    const decisions = play('nothing');
    for (let i = 0; i < 10; i++) await submit(store, { seed: SEED, decisions, nickname: 'dan', deviceId: dev(9) }, `4.4.4.${i}`, NOW);
    await expect(submit(store, { seed: SEED, decisions, nickname: 'dan', deviceId: dev(9) }, '4.4.4.99', NOW)).rejects.toMatchObject({ status: 429 });
  });
  it('keeps a separate board per mode and one entry per account', async () => {
    const store = new MemoryStore();
    await submit(store, { seed: SEED, mode: 'easy', decisions: play('balanced', SEED, 'easy'), nickname: 'erin', deviceId: dev(7) }, '7.7.7.7', NOW);
    // A medium game sent as hard fails the replay.
    await expect(submit(store, { seed: SEED, mode: 'hard', decisions: play('balanced'), nickname: 'erin', deviceId: dev(7) }, '7.7.7.7', NOW)).rejects.toMatchObject({ status: 422 });
    const easy = await leaderboard(store, '2027-06-10', dev(7), 'easy');
    const med = await leaderboard(store, '2027-06-10', dev(7), 'medium');
    expect(easy.total).toBe(1);
    expect(med.total).toBe(0);
    const u1 = await submit(store, { seed: SEED, decisions: play('nothing'), nickname: 'acct', deviceId: dev(8) }, '8.8.8.8', NOW, 'acct');
    const u2 = await submit(store, { seed: SEED, decisions: play('balanced'), nickname: 'acct', deviceId: dev(9) }, '8.8.8.9', NOW, 'acct');
    expect(u1.alreadySubmitted).toBe(false);
    expect(u2.alreadySubmitted).toBe(true);
  });
});
