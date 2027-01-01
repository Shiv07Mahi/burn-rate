// Balance check for the campaign: npm run sim:levels -- --games 2000
// Plays every level with every bot on fresh companies and reports how often
// each bot clears the goal and earns each star.
import { mkdirSync, writeFileSync } from 'node:fs';
import { LEVELS, beginTurn, finalize, levelSeed, levelStars, newGame, resolve } from '../src/engine';
import { BOTS } from './bots';

const args = process.argv.slice(2);
const arg = (name: string, def: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const games = Number(arg('games', '2000'));
const only = arg('level', 'all');
const botArg = arg('bot', 'random,nothing,balanced,greedy');
const bots = BOTS.filter((b) => botArg.split(',').includes(b.id));
const pct = (x: number) => `${(x * 100).toFixed(1)}%`.padStart(6);

const out: Array<Record<string, unknown>> = [];
for (const level of LEVELS.filter((l) => only === 'all' || only.split(',').includes(l.id))) {
  console.log(`== ${level.n}. ${level.name} (${level.months} months) ==`);
  for (const bot of bots) {
    const stars = [0, 0, 0, 0];
    let dead = 0;
    for (let i = 0; i < games; i++) {
      const seed = levelSeed(level.id, `sim${i}`);
      const policy = bot.make(seed);
      let s = newGame(seed, level.config);
      while (!s.over) {
        const t = beginTurn(s);
        s = resolve(s, policy(s, t), t);
      }
      const r = finalize(s);
      if (r.outcome === 'dead') dead += 1;
      stars[levelStars(level, s, r)] += 1;
    }
    const cleared = (games - stars[0]) / games;
    const two = (stars[2] + stars[3]) / games;
    const three = stars[3] / games;
    out.push({ level: level.id, bot: bot.id, games, cleared, twoStars: two, threeStars: three, dead: dead / games });
    console.log(`${bot.name.padEnd(20)} cleared ${pct(cleared)}  2★ ${pct(two)}  3★ ${pct(three)}  dead ${pct(dead / games)}`);
  }
}
mkdirSync('sim/out', { recursive: true });
writeFileSync('sim/out/levels.json', JSON.stringify({ games, report: out }, null, 2));
if (games >= 2000 && only === 'all') writeFileSync('src/level-stats.json', JSON.stringify(Object.fromEntries(out.filter((x) => x.bot === 'random').map((x) => [x.level, Math.round((x.cleared as number) * 1000) / 10])), null, 2) + '\n');
