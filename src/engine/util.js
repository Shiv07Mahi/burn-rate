"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pct = exports.usd = exports.cents = exports.clamp = void 0;
exports.interp = interp;
exports.band = band;
exports.active = active;
exports.product = product;
exports.sum = sum;
exports.addEffect = addEffect;
exports.clone = clone;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
exports.clamp = clamp;
/** Round a dollar value to whole cents. */
const cents = (x) => Math.round(x * 100) / 100;
exports.cents = cents;
/** Straight-line interpolation over sorted [x, y] points, flat beyond the
 * first point and extended along the last segment beyond the last point. */
function interp(table, x) {
    if (x <= table[0][0])
        return table[0][1];
    for (let i = 1; i < table.length; i++) {
        const [x1, y1] = table[i];
        if (x <= x1) {
            const [x0, y0] = table[i - 1];
            return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
        }
    }
    const [xa, ya] = table[table.length - 2];
    const [xb, yb] = table[table.length - 1];
    return yb + ((yb - ya) * (x - xb)) / (xb - xa);
}
/** Step lookup: first row whose upper bound is above x. */
function band(table, x) {
    for (const [upper, v] of table)
        if (x < upper)
            return v;
    return table[table.length - 1][1];
}
function active(s, kind, month) {
    return s.effects.filter((e) => e.kind === kind && e.from <= month && month <= e.until);
}
function product(s, kind, month) {
    let p = 1;
    for (const e of active(s, kind, month))
        p *= e.value;
    return p;
}
function sum(s, kind, month) {
    let t = 0;
    for (const e of active(s, kind, month))
        t += e.value;
    return t;
}
function addEffect(s, kind, value, from, months, source) {
    s.effects.push({ kind, value, from, until: from + months - 1, source });
}
function clone(x) {
    return structuredClone(x);
}
const usd = (x) => {
    const sign = x < 0 ? '-' : '';
    const a = Math.abs(x);
    if (a >= 1_000_000)
        return `${sign}$${(a / 1_000_000).toFixed(a >= 10_000_000 ? 1 : 2)}M`;
    if (a >= 10_000)
        return `${sign}$${Math.round(a / 1000)}k`;
    if (a >= 1_000)
        return `${sign}$${(a / 1000).toFixed(1)}k`;
    return `${sign}$${Math.round(a)}`;
};
exports.usd = usd;
const pct = (x, digits = 1) => `${(x * 100).toFixed(digits)}%`;
exports.pct = pct;
