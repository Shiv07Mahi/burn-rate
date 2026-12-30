// The in-game advisor: one plain-English hint per month, picked from the
// state. Pure, so the same month always gets the same advice.
import { PARAMS } from './params';
import { burnMultiple, cacEffective, grossMarginNow, growthRatio, mrrOf } from './economics';
import { MOVES } from './moves';
import { project } from './preview';
import type { GameState, Turn } from './state';
import { pct, usd } from './util';

export type Tone = 'info' | 'good' | 'warn' | 'danger';
export interface Advice {
  tone: Tone;
  title: string;
  text: string;
}

export function advise(s: GameState, turn: Turn): Advice {
  const p = project(s);
  const runway = p.runway;
  const mrr = mrrOf(s);
  const G = growthRatio(s);
  const gm = grossMarginNow(s, s.month);
  const ltv = p.churn > 0 ? (s.arpu * gm) / p.churn : Infinity;
  const cac = cacEffective(s, s.month);
  const stage = PARAMS.fundraise.stages[s.roundsRaised];
  const clearsGate = !!stage && mrr >= stage.minMrr && G >= stage.minG && burnMultiple(s) <= stage.maxBurnMultiple && gm >= stage.minGm;

  if (s.month === 1 && s.history.length === 0) {
    return { tone: 'info', title: 'Month 1', text: 'Pick up to 2 moves, then end the month. Watch the fuse: runway is how many months of cash you have left at this burn.' };
  }
  if (s.round) {
    return { tone: 'info', title: 'Round in progress', text: `Investors are reading your numbers. Term sheets land in month ${s.round.closeMonth}. Growth between now and then sets your price.` };
  }
  if (runway < 4) {
    return { tone: 'danger', title: 'Under 4 months of cash', text: 'A round takes 2 months to close and VCs discount desperate founders. Cut burn now: ads, salaries or a layoff. Venture debt helps if MRR is over $20k.' };
  }
  if (runway < 9 && turn.offers.includes('pitch') && clearsGate) {
    return { tone: 'warn', title: 'Time to raise', text: `You have ${runway.toFixed(1)} months of cash and you clear the ${stage!.name} bar. Raising takes 2 months, so pitching now leaves room if it fails.` };
  }
  if (runway < 9 && stage) {
    return { tone: 'warn', title: 'Runway is getting short', text: `${stage.name} investors want MRR of ${usd(stage.minMrr)}+ and ${stage.minG}x growth over 3 months. You are at ${usd(mrr)} and ${G.toFixed(2)}x. Grow fast or cut burn.` };
  }
  if (s.morale < PARAMS.morale.lowThreshold) {
    return { tone: 'warn', title: `Team morale is ${s.morale}`, text: `Low morale costs a point of quality every month, and under ${PARAMS.morale.quitThreshold} people start quitting. Paying founders, hiring and raising all lift it.` };
  }
  if (p.netBurn <= 0) {
    return { tone: 'good', title: 'Default alive', text: 'You bring in more than you spend. You can survive forever at this pace. The question now is how fast you can grow.' };
  }
  if (Number.isFinite(ltv) && ltv < cac) {
    return { tone: 'warn', title: 'Customers cost more than they are worth', text: `A customer brings ${usd(ltv)} over their lifetime but costs ${usd(cac)} in ads to win. Fix churn or price before buying growth.` };
  }
  if (p.churn > 0.06) {
    return { tone: 'warn', title: `Churn is ${pct(p.churn)} a month`, text: 'You lose customers almost as fast as you win them. Customer success and product quality slow the leak.' };
  }
  if (Number.isFinite(ltv) && ltv / cac > 3 && runway > 12) {
    return { tone: 'good', title: 'Growth pays here', text: `Each customer is worth ${(ltv / cac).toFixed(1)}x what it costs to win. With ${runway.toFixed(0)} months of runway, spending on growth is the right bet.` };
  }
  if (s.arpu / s.arpuRef < 1.15 && turn.offers.includes('raise_price')) {
    return { tone: 'info', title: 'Pricing is the cheapest lever', text: `${MOVES.raise_price.name} adds 20% to revenue overnight. It costs some churn for 2 months and fewer signups.` };
  }
  return { tone: 'info', title: `Month ${s.month}`, text: `Runway ${Number.isFinite(runway) ? runway.toFixed(1) : 'unlimited'} months, MRR ${usd(mrr)}, growth ${G.toFixed(2)}x over 3 months. Keep burn below the speed you grow.` };
}
