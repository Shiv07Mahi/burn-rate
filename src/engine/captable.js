"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ownership = exports.totalShares = void 0;
exports.initialCapTable = initialCapTable;
exports.roundMath = roundMath;
exports.issueRound = issueRound;
exports.issueWarrant = issueWarrant;
const params_1 = require("./params");
function initialCapTable() {
    const c = params_1.PARAMS.capTable;
    return [
        { id: 'founders', name: 'Founders (you)', kind: 'founder', shares: c.founders },
        { id: 'angels', name: 'Angels', kind: 'angel', shares: c.angels },
        { id: 'pool', name: 'Option pool', kind: 'pool', shares: c.pool },
    ];
}
const totalShares = (cap) => cap.reduce((t, h) => t + h.shares, 0);
exports.totalShares = totalShares;
const ownership = (cap, id) => {
    const h = cap.find((x) => x.id === id);
    return h ? h.shares / (0, exports.totalShares)(cap) : 0;
};
exports.ownership = ownership;
/** The option pool shuffle. Investors require the pool to be poolTarget of
 * post-money, created before they buy in, so existing holders absorb it.
 *   P_new = max(0, (p* S_pre - P_0 (1 - f)) / (1 - f - p*))
 *   S_post = (S_pre + P_new) / (1 - f),  S_investor = f S_post */
function roundMath(cap, raise, pre, poolTarget) {
    const sPre = (0, exports.totalShares)(cap);
    const p0 = cap.find((h) => h.kind === 'pool')?.shares ?? 0;
    const f = raise / (pre + raise);
    let poolNew = 0;
    if (poolTarget !== null) {
        poolNew = Math.max(0, Math.round((poolTarget * sPre - p0 * (1 - f)) / (1 - f - poolTarget)));
    }
    const investorShares = Math.round((f * (sPre + poolNew)) / (1 - f));
    const postShares = sPre + poolNew + investorShares;
    const price = raise / investorShares;
    const founders = cap.find((h) => h.kind === 'founder')?.shares ?? 0;
    return {
        poolNewShares: poolNew,
        investorShares,
        postShares,
        price,
        effectivePre: sPre * price,
        founderAfter: founders / postShares,
    };
}
function issueRound(cap, raise, pre, poolTarget, investor, pref) {
    const m = roundMath(cap, raise, pre, poolTarget);
    const next = cap.map((h) => (h.kind === 'pool' ? { ...h, shares: h.shares + m.poolNewShares } : { ...h }));
    next.push({ id: investor.id, name: investor.name, kind: 'investor', shares: m.investorShares, pref });
    return next;
}
/** Issue a warrant for a fraction of the company after issue. */
function issueWarrant(cap, fraction, id, name) {
    const s = (0, exports.totalShares)(cap);
    const shares = Math.round((fraction * s) / (1 - fraction));
    return [...cap.map((h) => ({ ...h })), { id, name, kind: 'lender', shares }];
}
