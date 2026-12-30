// Monte Carlo harness: npm run sim -- --games 10000 --bot all
import { mkdirSync, writeFileSync } from 'node:fs';
import { beginTurn, dailyConfig, dailySeed, finalize, newGame, resolve, seedDate, MODE_IDS, type Mode, type MoveId } from '../src/engine';
import { BOTS, type Bot } from './bots';

const args = process.argv.slice(2);
const arg = (name: string, def: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const games = Number(arg('games', '10000'));
const botArg = arg('bot', 'all');
const startDate = arg('from', '2027-01-01');
const modeArg = arg('mode', 'all');
const modes: Mode[] = modeArg === 'all' ? MODE_IDS : (modeArg.split(',') as Mode[]);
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

function runBot(bot: Bot, list: string[], mode: Mode) {
  const outcomes: Record<string, number> = { dead: 0, acquired: 0, zombie: 0, survivor: 0, fired: 0, ipo: 0 };
  const deathMonths: number[] = [];
  const payouts: number[] = [];
  const stages: Record<string, number> = { Seed: 0, 'Series A': 0, 'Series B': 0 };
  const offered: Record<string, number> = {};
  const picked: Record<string, number> = {};
  const eventFired: Record<string, { games: number; survived: number }> = {};
  let survivedAll = 0;
  for (const seed of list) {
    const policy = bot.make(seed);
    let s = newGame(seed, dailyConfig(mode, seedDate(seed)!));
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
    mode,
    name: bot.name,
    games: n,
    survivalRate: survivedAll / n,
    reachedMonth36: (outcomes.zombie + outcomes.survivor + outcomes.ipo) / n,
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
const report: ReturnType<typeof runBot>[] = [];
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const money = (x: number) => (x >= 1e6 ? `$${(x / 1e6).toFixed(2)}M` : `$${Math.round(x / 1000)}k`);
for (const mode of modes) {
  console.log(`== ${mode} ==`);
  for (const bot of bots) {
    const t0 = Date.now();
    const r = runBot(bot, list, mode);
    report.push(r);
    console.log(
      `${r.name.padEnd(20)} alive ${pct(r.survivalRate).padStart(6)}  month36 ${pct(r.reachedMonth36).padStart(6)}  ` +
        `dead ${pct(r.outcomes.dead).padStart(6)} acq ${pct(r.outcomes.acquired).padStart(5)} fired ${pct(r.outcomes.fired).padStart(5)} zombie ${pct(r.outcomes.zombie).padStart(6)} surv ${pct(r.outcomes.survivor).padStart(6)} ipo ${pct(r.outcomes.ipo).padStart(5)}  ` +
        `med death m${r.medianDeathMonth}  med pay ${money(r.medianPayout)}  p90 ${money(r.p90Payout)}  ` +
        `Seed ${pct(r.raised.Seed)} A ${pct(r.raised['Series A'])}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`,
    );
  }
}
mkdirSync('sim/out', { recursive: true });
writeFileSync('sim/out/report.json', JSON.stringify({ games, from: startDate, generatedInMs: Date.now() - started, report }, null, 2));
console.log('Wrote sim/out/report.json');

// The landing page shows the headline stats, so keep them in the repo, but
// only from a full run.
const r1 = (x: number) => Math.round(x * 1000) / 10;
if (games >= 10_000 && botArg === 'all' && modeArg === 'all') {
  const per = Object.fromEntries(modes.map((m) => {
    const rnd = report.find((r) => r.bot === 'random' && r.mode === m)!;
    const bal = report.find((r) => r.bot === 'balanced' && r.mode === m)!;
    return [m, { randomAlive: r1(rnd.survivalRate), randomReachedMonth36: r1(rnd.reachedMonth36), randomSoldEarly: r1(rnd.outcomes.acquired), randomMedianDeathMonth: rnd.medianDeathMonth, balancedAlive: r1(bal.survivalRate) }];
  }));
  const stats = { games, from: startDate, ...per.medium, modes: per };
  writeFileSync('src/sim-stats.json', JSON.stringify(stats, null, 2) + '\n');
  console.log('Wrote src/sim-stats.json');
}
