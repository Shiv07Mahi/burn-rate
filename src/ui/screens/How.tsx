import type { ReactNode } from 'react';
import { EVENTS, MOVES, MOVE_IDS, PARAMS } from '../../engine';
import { Panel } from '../components/Panel';
import { usd } from '../format';

const REPO = (import.meta.env.VITE_REPO_URL as string | undefined) ?? 'https://github.com/Shiv07Mahi/burn-rate';

const P = PARAMS;

function F({ children }: { children: ReactNode }) {
  return <pre className="num my-2 overflow-x-auto rounded border border-line bg-ink p-3 text-[13px] leading-relaxed">{children}</pre>;
}

export function HowScreen() {
  const st = P.start;
  return (
    <div className="grid gap-4">
      <Panel>
        <h1 className="text-2xl font-semibold">How the engine works</h1>
        <p className="mt-2 max-w-prose text-dim">
          One month is one step of a pure function: <code className="num">resolve(state, decision) → state</code>. The same TypeScript engine runs in your browser,
          in the leaderboard API that checks your score, and in the simulation harness. Every number below is live from{' '}
          <a className="text-accent underline" href={`${REPO}/blob/main/src/engine/params.ts`} target="_blank" rel="noreferrer">params.ts</a>.
          The full source is on <a className="text-accent underline" href={REPO} target="_blank" rel="noreferrer">GitHub</a>.
        </p>
      </Panel>

      <Panel title="Revenue, costs and burn">
        <F>{`MRR       = customers x price + enterprise MRR
COGS      = (1 - gross margin) x MRR            gross margin starts at ${st.grossMargin * 100}%
Payroll   = founders x salary + every hire's salary
Opex      = payroll + ad spend + fixed ${usd(P.costs.fixedOpex)} + one-offs
Net burn  = opex + COGS - MRR
Cash next = cash - net burn - debt service - prepaid revenue + raised + prepaid upfront
Runway    = cash / (net burn + debt service + prepaid revenue)`}</F>
        <p className="text-sm text-dim">The default company starts with {usd(st.cash)}, {st.customers} customers at {usd(st.arpu)}, {st.founders} founders at {usd(st.founderSalary)} and {st.engineers} engineer at {usd(P.costs.engineer)}: $5,000 MRR, $27,250 net burn and 18.3 months of runway. Daily companies shift price, churn and customers a little and always start with {P.company.runwayMin} to {P.company.runwayMax} months of runway.</p>
      </Panel>

      <Panel title="Customers">
        <F>{`quality multiplier m_Q = ${P.quality.multMin} + ${P.quality.multSpan} x quality / 100
paid CAC        = base CAC ${usd(P.growth.cacBase)} x (1 + ad spend / ${usd(P.growth.adSaturation)})
new from ads    = ad spend / paid CAC x m_Q
new from sales  = ramped reps x ${P.growth.repCustomersPerMonth} x m_Q
new organic     = (${P.growth.organicBase} + ${P.growth.organicPerCustomer} x customers + partnerships) x m_Q
new customers   = (ads + sales + organic) x price conversion x (1 + noise)   noise in ±${P.growth.noise * 100}%
churn           = base churn x (1.5 - quality / 100) x price elasticity x shocks + churn points
quality next    = quality + ${P.quality.perEngineer} x ramped engineers - ${P.quality.decay} (tech debt)`}</F>
        <p className="text-sm text-dim">Hires ramp for {P.growth.rampMonths} months before they produce anything. Price elasticity and price conversion are lookup tables with straight-line interpolation, so the browser and the server compute identical numbers.</p>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <Table head={['Price vs start', 'Churn x']} rows={P.elasticity.map(([x, y]) => [`${x}x`, `${y}`])} />
          <Table head={['Price vs start', 'New customers x']} rows={P.conversion.map(([x, y]) => [`${x}x`, `${y}`])} />
        </div>
      </Panel>

      <Panel title="Unit economics">
        <F>{`LTV            = price x gross margin / churn
blended CAC    = (ad spend + sales and marketing payroll) / (new from ads + new from sales)
payback        = blended CAC / (price x gross margin)
G              = MRR now / MRR 3 months ago
burn multiple  = net burn over the last 3 months / net new MRR over those months`}</F>
      </Panel>

      <Panel title="Fundraising">
        <F>{`pre-money = max(floor, ARR x stage multiple x f_growth x f_eff x f_margin x f_market x f_signal x f_desperation)`}</F>
        <Table head={['Stage', 'Gate', 'Multiple', 'Floor']} rows={P.fundraise.stages.map((s) => [
          s.name,
          [`MRR ${usd(s.minMrr)}+`, `G ${s.minG}+`, Number.isFinite(s.maxBurnMultiple) ? `burn multiple ≤ ${s.maxBurnMultiple}` : '', s.minGm ? `GM ${s.minGm * 100}%+` : ''].filter(Boolean).join(', '),
          `${s.multiple}x ARR`,
          usd(s.floor),
        ])} />
        <p className="mt-3 text-sm text-dim">f_growth: G under 1.1 gives 0.5, up to 1.2 gives 0.75, up to 1.33 gives 1.0, up to 1.5 gives 1.3, above gives 1.6. f_eff: burn multiple 1 or less gives 1.3, up to 2 gives 1.1, up to 3 gives 0.9, above 3 gives 0.7, flat MRR gives 0.5. f_margin: gross margin / 75%, clamped to 0.7 to 1.1. f_signal: 0.9 per failed raise. f_desperation: 0.8 under 3 months of runway.</p>
        <p className="mt-2 text-sm text-dim">Three VCs each roll interest. The clean sheet raises pre/3 at 1x non-participating. The big headline sheet prices 30% higher but takes a 2x participating preference. Small and fast raises pre/6 at 0.9x with no pool top-up.</p>
        <F>{`The option pool shuffle (pool target p* = ${P.fundraise.poolTarget * 100}% of post-money, created before investors buy in)
f       = raise / (pre + raise)
P_new   = max(0, (p* x S_pre - P_0 x (1 - f)) / (1 - f - p*))
S_post  = (S_pre + P_new) / (1 - f)
S_inv   = f x S_post`}</F>
        <p className="text-sm text-dim">Worked example: $1M at $3M pre on the starting cap table adds 961,538 pool shares. You drop from 85% to 58.2%, and existing holders were really priced at about $2.74M, not $3M.</p>
      </Panel>

      <Panel title="Exit and score">
        <p className="text-sm">At an acquisition or the end of month 36, the exit value pays out in this order: venture debt, then preferences from the newest round to the oldest, then common. A non-participating investor takes the larger of its preference or its as-converted share. A participating one takes both. Your score is the founder payout.</p>
        <ul className="mt-2 list-disc pl-5 text-sm text-dim">
          <li>Acquired: exit at {P.scoring.acquisitionMultiple} x ARR.</li>
          <li>Zombie (alive with ARR under {P.scoring.zombieArrGrowth}x month 1): exit at {P.scoring.zombieMultiple} x ARR.</li>
          <li>Survivor: Series A pricing on your last 3 months, with no floor and no desperation factor.</li>
          <li>Dead: $0, ranked by the month you died, then by peak MRR.</li>
        </ul>
        <p className="mt-2 text-sm text-dim">The costliest decision: the engine replays your game once for every month and every other pair of moves you were offered, keeping your later decisions where they are still legal. Every random draw is keyed by seed, purpose and month, so a replay sees the same luck.</p>
      </Panel>

      <Panel title="Randomness and fairness">
        <p className="text-sm">The daily seed is <code className="num">burnrate-YYYY-MM-DD</code> in UTC. cyrb128 hashes it with a stream name and month, and sfc32 turns that into random numbers. There is one stream each for the company, offers, events, noise, deals and VCs, so a different move in month 7 never changes your luck in month 8.</p>
        <p className="mt-2 text-sm text-dim">Game logic only uses + - x /, floor, round, min and max. No power functions, no clock, no Math.random. When you submit, the server replays your decision list from the seed and computes the score itself. It never trusts a score sent by the browser.</p>
      </Panel>

      <Panel title={`Moves (${MOVE_IDS.length})`}>
        <Table head={['Move', 'Cost', 'Effect', 'Lesson']} rows={MOVE_IDS.map((id) => [MOVES[id].name, MOVES[id].cost, MOVES[id].effect, MOVES[id].lesson])} />
      </Panel>

      <Panel title={`Events (${EVENTS.length})`}>
        <p className="mb-2 text-sm text-dim">Each month there is a {P.events.chancePerMonth * 100}% chance of an event, drawn by weight from the ones whose conditions hold. Each fires at most {P.events.maxFiresPerEvent} times a game.</p>
        <Table head={['Event', 'Weight', 'A', 'B']} rows={EVENTS.map((e) => [e.title, String(e.weight), e.A.label, e.B?.label ?? '-'])} />
      </Panel>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-dim">{head.map((h) => <th key={h} className="py-1 pr-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line align-top">{r.map((c, j) => <td key={j} className="py-1 pr-3">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
