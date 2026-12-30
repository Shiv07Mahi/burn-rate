// Regenerate tests/golden.json after a deliberate balance change: npx tsx tests/make-golden.ts
import { writeFileSync } from 'node:fs';
import { beginTurn, dailySeed, finalize, newGame, playGame, resolve, type Decision, type GameConfig } from '../src/engine';
import { BOTS } from '../sim/bots';

// A scripted game: the balanced bot, never selling, against a rival, on a
// fixed daily seed that raises a round and reaches month 36.
const config: GameConfig = { mode: 'medium', era: 'normal', rival: true };
let seed = '';
let decisions: Decision[] = [];
for (let day = 1; day <= 28; day++) {
  seed = dailySeed(`2027-01-${String(day).padStart(2, '0')}`);
  const policy = BOTS.find((b) => b.id === 'balanced')!.make(seed);
  let s = newGame(seed, config);
  decisions = [];
  while (!s.over) {
    const t = beginTurn(s);
    const d = { ...policy(s, t), exit: undefined };
    decisions.push(d);
    s = resolve(s, d, t);
  }
  if (s.history.length === 36 && s.stagesRaised.length > 0) break;
}
const played = playGame(seed, decisions, config);
const rows = played.final.history.map((h) => [h.month, Math.round(h.cashEnd), Math.round(h.mrr), +h.customers.toFixed(3), h.quality]);
const r = finalize(played.final);
writeFileSync(new URL('./golden.json', import.meta.url), JSON.stringify({ seed, config, decisions, rows, outcome: r.outcome, founderPayout: Math.round(r.founderPayout) }, null, 1));
console.log(`golden: ${seed}, ${rows.length} months, ${r.outcome}, raised ${played.final.stagesRaised.join('+')}, payout ${Math.round(r.founderPayout)}`);
