"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.endValuation = endValuation;
exports.finalize = finalize;
exports.rankScore = rankScore;
const params_1 = require("./params");
const economics_1 = require("./economics");
const fundraise_1 = require("./fundraise");
const waterfall_1 = require("./waterfall");
/** End-of-game valuation: Series A pricing on the final 3 months (trailing
 * averages), with no floor and no desperation factor. */
function endValuation(s) {
    return (0, fundraise_1.preMoney)(s, params_1.PARAMS.scoring.endStage, (0, fundraise_1.factors)(s, false, true), false);
}
function finalize(s) {
    const debt = s.debt?.balance ?? 0;
    const mrr = (0, economics_1.mrrOf)(s);
    let outcome;
    let exitValue = 0;
    let deathMonth;
    let monthsSurvived;
    if (s.outcome === 'dead') {
        outcome = 'dead';
        deathMonth = s.month;
        monthsSurvived = s.month - 1;
    }
    else if (s.outcome === 'acquired') {
        outcome = 'acquired';
        exitValue = s.exitValue ?? mrr * 12 * params_1.PARAMS.scoring.acquisitionMultiple;
        monthsSurvived = s.month - 1;
    }
    else {
        monthsSurvived = params_1.PARAMS.months;
        const firstArr = (s.history[0]?.mrr ?? mrr) * 12;
        if (mrr * 12 < firstArr * params_1.PARAMS.scoring.zombieArrGrowth) {
            outcome = 'zombie';
            exitValue = mrr * 12 * params_1.PARAMS.scoring.zombieMultiple;
        }
        else {
            outcome = 'survivor';
            exitValue = endValuation(s);
        }
    }
    const w = (0, waterfall_1.waterfall)(s.captable, exitValue, debt);
    const payout = outcome === 'dead' ? 0 : (0, waterfall_1.founderPayout)(w);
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
/** One number for the leaderboard's sorted set. Anyone alive at the end
 * ranks above anyone who died; the dead rank by month, then by peak MRR. */
function rankScore(outcome, payout, deathMonth, peakMrr) {
    if (outcome === 'dead')
        return deathMonth * 10_000_000 + Math.min(Math.round(peakMrr), 9_999_999);
    return 1_000_000_000_000 + Math.round(payout);
}
