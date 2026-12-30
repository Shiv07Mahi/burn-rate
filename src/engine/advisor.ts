// The in-game advisor: one plain-English hint per month, picked from the
// state. Pure, so the same month always gets the same advice.
import { PARAMS } from './params';
import { burnMultiple, cacEffective, grossMarginNow, growthRatio, mrrOf } from './economics';
import { MOVES } from './moves';
import { project } from './preview';
import type { GameState, Turn } from './state';
import { pct, usd } from './util';
import { marketBar } from './economics';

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
  if (turn.exitOffer) {
    const x = turn.exitOffer;
    return { tone: x.multiple >= 5 ? 'good' : 'info', title: `${x.buyer} offers ${x.multiple}x revenue`, text: x.multiple >= 5 ? `That is a strong price: ${usd(x.value)}. Keep building only if you are sure you will be worth more by month 36.` : `${usd(x.value)} is a modest price. With ${runway.toFixed(0)} months of runway, you may do better by growing.` };
  }
  if (turn.boardMeeting && s.board) {
    const short = s.board.target - mrr;
    return { tone: short > 0 ? 'danger' : 'good', title: 'Board meeting this month', text: short > 0 ? `You are ${usd(short)} short of the board's target. ${s.board.strikes === 1 ? 'One more strike and you are fired.' : 'Missing it is a strike.'} Moves that add MRR right now matter most: a price rise or an enterprise deal.` : 'You are on target. Ending the month earns the board\'s trust.' };
  }
  if (s.foundersCut && s.founders >= 2 && s.unpaidMonths >= PARAMS.founders.cofounderLeavesAfter - 2) {
    return { tone: 'danger', title: 'Your co-founder is close to leaving', text: `Unpaid for ${s.unpaidMonths} months. At ${PARAMS.founders.cofounderLeavesAfter}, they walk and take product knowledge with them. Paying the founders again keeps them.` };
  }
  if (s.month >= PARAMS.stagnation.fromMonth - 2 && s.history.length > 6) {
    const then = s.history[s.history.length - 6]?.mrr ?? 0;
    if (then > 0 && mrr / then < PARAMS.stagnation.minGrowth && (s.month - PARAMS.stagnation.fromMonth + 6) % 6 >= 4) {
      return { tone: 'warn', title: 'Growth has stalled', text: `MRR is up only ${Math.round((mrr / then - 1) * 100)}% in 6 months. Under ${Math.round((PARAMS.stagnation.minGrowth - 1) * 100)}%, your best people start leaving. Find growth: a partnership, ads that pay back, or a pivot.` };
    }
  }
  if (s.rival && !s.rival.over && s.rival.quality > s.quality + 10) {
    return { tone: 'warn', title: 'Your rival has the better product', text: `Their quality is ${Math.round(s.rival.quality)}, yours ${Math.round(s.quality)}. They win more of every month's new customers. Engineers or a big feature close the gap.` };
  }
  if (s.quality < marketBar(s.month) - 10) {
    return { tone: 'warn', title: 'The product is falling behind', text: `Customers expect quality of ${marketBar(s.month)}. Yours is ${Math.round(s.quality)}, and every point behind adds churn. Hire an engineer or ship a feature.` };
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
