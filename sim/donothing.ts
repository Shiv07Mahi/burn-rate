// Prints the do-nothing game on the default company, with no events and no noise.
import { baseState } from '../src/engine/company';
import { applyMonth, monthMath, runwayMonths } from '../src/engine/economics';

const s = baseState('default');
const m1 = monthMath(s, 0);
console.log(`Month 1: MRR ${m1.mrr}, net burn ${m1.netBurn}, runway ${runwayMonths(s.cash, m1.runwayBurn).toFixed(1)}`);
for (let t = 1; t <= 36; t++) {
  const r = applyMonth(s, 0);
  s.month = t + 1;
  console.log(`${String(t).padStart(2)} cash ${Math.round(r.cashEnd).toString().padStart(8)} N ${r.customers.toFixed(1).padStart(6)} MRR ${Math.round(r.mrr).toString().padStart(6)} Q ${r.quality} churn ${(r.churnRate*100).toFixed(2)}%`);
  if (r.cashEnd < 0) { console.log(`Dead in month ${t}`); break; }
}
