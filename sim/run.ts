// Monte Carlo harness: npm run sim -- --games 10000 --bot all
import { mkdirSync, writeFileSync } from 'node:fs';
import { beginTurn, dailySeed, finalize, newGame, resolve, type MoveId } from '../src/engine';
import { BOTS, type Bot } from './bots';

const args = process.argv.slice(2);
const arg = (name: string, def: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const games = Number(arg('games', '10000'));
const botArg = arg('bot', 'all');
const startDate = arg('from', '2027-01-01');
const bots = botArg === 'all' ? BOTS : BOTS.filter((b) => botArg.split(',').includes(b.id));

function seeds(n: number): string[] {
  const out: string[] = [];
  const d = new Date(`${startDate}T00:00:00Z`);
  for (let i = 0; i < n; i++) {
    out.push(dailySeed(d.toISOString().slice(0, 10)));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

const quantile = (xs: number[], q: number) => {
  if (!xs.length) return 0;
  const a = [...xs].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(q * a.length))];
};

function runBot(bot: Bot, list: string[]) {
  const outcomes: Record<string, number> = { dead: 0, acquired: 0, zombie: 0, survivor: 0 };
  const deathMonths: number[] = [];
  const payouts: number[] = [];
  const stages: Record<string, number> = { Seed: 0, 'Series A': 0, 'Series B': 0 };
  const offered: Record<string, number> = {};
  const picked: Record<string, number> = {};
  const eventFired: Record<string, { games: number; survived: number }> = {};
  let survivedAll = 0;
  for (const seed of list) {
    const policy = bot.make(seed);
    let s = newGame(seed);
    while (!s.over) {
      const t = beginTurn(s);
      for (const m of t.offers) offered[m] = (offered[m] ?? 0) + 1;
      const d = policy(s, t);
      for (const m of d.moves) picked[m] = (picked[m] ?? 0) + 1;
      s = resolve(s, d, t);
    }
    const r = finalize(s);
    outcomes[r.outcome] += 1;
    const alive = r.outcome !== 'dead';
    if (alive) survivedAll += 1;
    if (r.outcome === 'dead') deathMonths.push(r.deathMonth!);
    payouts.push(r.founderPayout);
    for (const st of s.stagesRaised) stages[st] = (stages[st] ?? 0) + 1;
    for (const id of Object.keys(s.eventFires)) {
      eventFired[id] ??= { games: 0, survived: 0 };
      eventFired[id].games += 1;
      if (alive) eventFired[id].survived += 1;
    }
  }
  const n = list.length;
  const moveRates: Record<string, { offered: number; pickRate: number }> = {};
  for (const m of Object.keys(offered) as MoveId[]) moveRates[m] = { offered: offered[m], pickRate: (picked[m] ?? 0) / offered[m] };
  return {
    bot: bot.id,
    name: bot.name,
    games: n,
    survivalRate: survivedAll / n,
    reachedMonth36: (outcomes.zombie + outcomes.survivor) / n,
    medianDeathMonth: quantile(deathMonths, 0.5),
    outcomes: Object.fromEntries(Object.entries(outcomes).map(([k, v]) => [k, v / n])),
    medianPayout: quantile(payouts, 0.5),
    p90Payout: quantile(payouts, 0.9),
    raised: Object.fromEntries(Object.entries(stages).map(([k, v]) => [k, v / n])),
    moves: moveRates,
    events: Object.fromEntries(Object.entries(eventFired).map(([k, v]) => [k, { fireRate: v.games / n, survivalWhenFired: v.survived / v.games }])),
  };
}

const list = seeds(games);
const started = Date.now();
const report = [];
for (const bot of bots) {
  const t0 = Date.now();
  const r = runBot(bot, list);
  report.push(r);
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const money = (x: number) => (x >= 1e6 ? `$${(x / 1e6).toFixed(2)}M` : `$${Math.round(x / 1000)}k`);
  console.log(
    `${r.name.padEnd(20)} alive ${pct(r.survivalRate).padStart(6)}  month36 ${pct(r.reachedMonth36).padStart(6)}  ` +
      `dead ${pct(r.outcomes.dead).padStart(6)} acq ${pct(r.outcomes.acquired).padStart(5)} zombie ${pct(r.outcomes.zombie).padStart(6)} surv ${pct(r.outcomes.survivor).padStart(6)}  ` +
      `med death m${r.medianDeathMonth}  med pay ${money(r.medianPayout)}  p90 ${money(r.p90Payout)}  ` +
      `Seed ${pct(r.raised.Seed)} A ${pct(r.raised['Series A'])} B ${pct(r.raised['Series B'])}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`,
  );
}
mkdirSync('sim/out', { recursive: true });
writeFileSync('sim/out/report.json', JSON.stringify({ games, from: startDate, generatedInMs: Date.now() - started, report }, null, 2));
console.log('Wrote sim/out/report.json');

// The landing page shows the headline stat, so keep it in the repo, but only
// from a full run.
const rnd = report.find((r) => r.bot === 'random');
if (rnd && games >= 10_000 && botArg === 'all') {
  const stats = {
    games,
    from: startDate,
    randomReachedMonth36: Math.round(rnd.reachedMonth36 * 1000) / 10,
    randomSoldEarly: Math.round(rnd.outcomes.acquired * 1000) / 10,
    randomMedianDeathMonth: rnd.medianDeathMonth,
    balancedAlive: Math.round((report.find((r) => r.bot === 'balanced')?.survivalRate ?? 0) * 1000) / 10,
  };
  writeFileSync('src/sim-stats.json', JSON.stringify(stats, null, 2) + '\n');
  console.log('Wrote src/sim-stats.json');
}
