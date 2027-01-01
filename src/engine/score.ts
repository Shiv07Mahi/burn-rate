import { PARAMS } from './params';
import { gameMonths } from './level-ids';
import { mrrOf } from './economics';
import { factors, preMoney } from './fundraise';
import type { GameState, Outcome } from './state';
import { founderPayout, waterfall, type Waterfall } from './waterfall';

export interface Result {
  outcome: Outcome;
  exitValue: number;
  waterfall: Waterfall;
  founderPayout: number;
  monthsSurvived: number;
  deathMonth?: number;
  peakMrr: number;
  finalMrr: number;
  rankScore: number;
}

/** End-of-game valuation: Series A pricing on the final 3 months (trailing
 * averages), with no floor and no desperation factor. */
export function endValuation(s: GameState): number {
  return preMoney(s, PARAMS.scoring.endStage, factors(s, false, true), false);
}

export function finalize(s: GameState): Result {
  const debt = s.debt?.balance ?? 0;
  const mrr = mrrOf(s);
  let outcome: Outcome;
  let exitValue = 0;
  let deathMonth: number | undefined;
  let monthsSurvived: number;

  if (s.outcome === 'dead') {
    outcome = 'dead';
    deathMonth = s.month;
    monthsSurvived = s.month - 1;
  } else if (s.outcome === 'fired') {
    outcome = 'fired';
    exitValue = mrr * 12 * PARAMS.scoring.firedMultiple;
    monthsSurvived = s.month - 1;
  } else if (s.outcome === 'acquired') {
    outcome = 'acquired';
    exitValue = s.exitValue ?? mrr * 12 * PARAMS.scoring.acquisitionMultiple;
    monthsSurvived = s.month - 1;
  } else {
    monthsSurvived = gameMonths(s.config);
    const firstArr = (s.history[0]?.mrr ?? mrr) * 12;
    if (mrr * 12 < firstArr * PARAMS.scoring.zombieArrGrowth) {
      outcome = 'zombie';
      exitValue = mrr * 12 * PARAMS.scoring.zombieMultiple;
    } else if (mrr * 12 >= PARAMS.scoring.ipoArr) {
      outcome = 'ipo';
      exitValue = endValuation(s) * PARAMS.scoring.ipoMultiple;
    } else {
      outcome = 'survivor';
      exitValue = endValuation(s);
    }
  }

  const w = waterfall(s.captable, exitValue, debt);
  const payout = outcome === 'dead' ? 0 : founderPayout(w);
  return {
    outcome,
    exitValue,
    waterfall: w,
    founderPayout: payout,
    monthsSurvived,
    deathMonth,
    peakMrr: s.peakMrr,
    finalMrr: mrr,
    rankScore: rankScore(outcome, payout, deathMonth ?? 0, s.peakMrr),
  };
}

/** One number for the leaderboard's sorted set. Everyone who did not go
 * broke ranks by what they took home, however the game ended. The dead rank
 * below them, by the month they died, then by peak MRR. */
export function rankScore(outcome: Outcome, payout: number, deathMonth: number, peakMrr: number): number {
  if (outcome === 'dead') return deathMonth * 10_000_000 + Math.min(Math.round(peakMrr), 9_999_999);
  return 1_000_000_000_000 + Math.round(payout);
}
