"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.project = project;
exports.previewMove = previewMove;
const economics_1 = require("./economics");
const moves_1 = require("./moves");
const util_1 = require("./util");
/** This month's numbers with no noise. Runs the same engine as the real month. */
function project(s, moves = []) {
    const x = (0, util_1.clone)(s);
    x.log = [];
    for (const m of moves)
        if (moves_1.MOVES[m].eligible(x))
            moves_1.MOVES[m].apply(x);
    const m = (0, economics_1.monthMath)(x, 0);
    return {
        netBurn: m.netBurn,
        runwayBurn: m.runwayBurn,
        runway: (0, economics_1.runwayMonths)(x.cash + x.raisedThisMonth, m.runwayBurn),
        newCustomers: m.newTotal,
        churn: m.churn,
        mrr: m.mrr,
        cashEnd: m.cashEnd,
    };
}
function previewMove(s, move, alsoPicked = []) {
    const before = project(s, alsoPicked);
    const after = project(s, [...alsoPicked, move]);
    // Steady state: the same move without this month's one-off costs.
    const x = (0, util_1.clone)(s);
    for (const m of [...alsoPicked, move])
        if (moves_1.MOVES[m].eligible(x))
            moves_1.MOVES[m].apply(x);
    x.oneOffs = 0;
    const y = (0, util_1.clone)(s);
    for (const m of alsoPicked)
        if (moves_1.MOVES[m].eligible(y))
            moves_1.MOVES[m].apply(y);
    y.oneOffs = 0;
    return { before, after, steadyBurnDelta: (0, economics_1.monthMath)(x, 0).runwayBurn - (0, economics_1.monthMath)(y, 0).runwayBurn };
}
