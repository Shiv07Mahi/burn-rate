"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.founderPayout = void 0;
exports.waterfall = waterfall;
/** Exit waterfall. Venture debt first, then preferences from the newest round
 * to the oldest, then common. A non-participating holder takes the larger of
 * its preference or its as-converted share; the check repeats until nobody
 * changes their choice. A participating holder takes both. */
function waterfall(cap, exitValue, debtBalance) {
    const exit = Math.max(0, exitValue);
    const debtPaid = Math.min(exit, Math.max(0, debtBalance));
    const afterDebt = exit - debtPaid;
    const preferred = cap.filter((h) => h.pref).sort((a, b) => b.pref.round - a.pref.round);
    // Non-participating holders convert in order of lowest preference per
    // share. Pick the largest k where converting the first k is consistent:
    // each converted holder gets at least its preference as common, and each
    // holder that kept its preference would not get more by converting.
    const np = preferred
        .filter((h) => !h.pref.participating)
        .sort((a, b) => (a.pref.invested * a.pref.multiple) / a.shares - (b.pref.invested * b.pref.multiple) / b.shares);
    let result = distribute(cap, preferred, new Set(), afterDebt);
    for (let k = np.length; k >= 0; k--) {
        const converted = new Set(np.slice(0, k).map((h) => h.id));
        const trial = distribute(cap, preferred, converted, afterDebt);
        const price = commonPrice(trial, cap);
        const ok = np.every((h, i) => {
            const owed = h.pref.invested * h.pref.multiple;
            return i < k ? price * h.shares >= owed - 1e-6 : price * h.shares <= owed + 1e-6 || trial.find((p) => p.id === h.id).preference < owed;
        });
        if (ok) {
            result = trial;
            break;
        }
    }
    if (debtPaid > 0) {
        result.unshift({ id: 'debt', name: 'Venture debt', kind: 'debt', preference: debtPaid, common: 0, total: debtPaid, converted: false });
    }
    return { exitValue: exit, debt: debtPaid, payouts: result };
}
function distribute(cap, preferred, converted, amount) {
    let left = amount;
    const prefPaid = new Map();
    for (const h of preferred) {
        if (converted.has(h.id))
            continue;
        const owed = h.pref.invested * h.pref.multiple;
        const paid = Math.min(left, owed);
        prefPaid.set(h.id, paid);
        left -= paid;
    }
    const inCommon = cap.filter((h) => !h.pref || converted.has(h.id) || h.pref.participating);
    const commonShares = inCommon.reduce((t, h) => t + h.shares, 0);
    return cap.map((h) => {
        const preference = prefPaid.get(h.id) ?? 0;
        const participates = inCommon.includes(h);
        const common = participates && commonShares > 0 ? (left * h.shares) / commonShares : 0;
        return { id: h.id, name: h.name, kind: h.kind, preference, common, total: preference + common, converted: converted.has(h.id) };
    });
}
function commonPrice(payouts, cap) {
    for (const p of payouts) {
        const h = cap.find((x) => x.id === p.id);
        if (p.common > 0 && h.shares > 0)
            return p.common / h.shares;
    }
    return 0;
}
const founderPayout = (w) => w.payouts.find((p) => p.kind === 'founder')?.total ?? 0;
exports.founderPayout = founderPayout;
