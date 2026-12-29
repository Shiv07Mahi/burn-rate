import { useEffect, useMemo, useState } from 'react';
import {
  EVENT_BY_ID, MOVES, PARAMS, beginTurn, ownership, burnMultiple, cacEffective, grossMarginNow, growthRatio, headcount, mrrOf, playGame, previewMove,
  project, qualityMult, ramped, resolve, type Choice, type Decision, type GameState, type MoveId, type Turn,
} from '../../engine';
import { CashChart } from '../components/Charts';
import { Num } from '../components/Num';
import { Button, Modal, Panel } from '../components/Panel';
import { Runway } from '../components/Runway';
import { months, pct, usd } from '../format';
import type { SavedRun } from '../storage';
import { EndScreen } from './End';
import { PitchScreen } from './Pitch';

interface Report {
  prev: GameState;
  next: GameState;
}

export function PlayScreen({ run, onDecide, onQuit, onLeaderboard, onPractice }: {
  run: SavedRun; onDecide: (d: Decision) => void; onQuit: () => void; onLeaderboard: () => void; onPractice: () => void;
}) {
  const played = useMemo(() => playGame(run.seed, run.decisions), [run]);
  const s = played.final;
  const [report, setReport] = useState<Report | null>(null);

  if (s.over && !report) {
    return <EndScreen run={run} played={played} onLeaderboard={onLeaderboard} onPractice={onPractice} onHome={onQuit} />;
  }

  const commit = (d: Decision, turn: Turn) => {
    const next = resolve(s, d, turn);
    setReport({ prev: s, next });
    onDecide(d);
  };

  return (
    <>
      {!s.over && <TurnView key={`${run.seed}-${s.month}`} s={s} run={run} onCommit={commit} onQuit={onQuit} />}
      {report && <MonthReport report={report} onClose={() => setReport(null)} />}
    </>
  );
}

function TurnView({ s, run, onCommit, onQuit }: { s: GameState; run: SavedRun; onCommit: (d: Decision, t: Turn) => void; onQuit: () => void }) {
  const turn = useMemo(() => beginTurn(s), [s]);
  const [sheet, setSheet] = useState<number | undefined>(undefined);
  const [eventChoice, setEventChoice] = useState<Choice | 'none' | undefined>(undefined);
  const [picks, setPicks] = useState<MoveId[]>([]);

  const needSheet = !!turn.sheets && sheet === undefined;
  const needEvent = !needSheet && !!turn.event && eventChoice === undefined;
  const ready = !needSheet && !needEvent;

  const toggle = (m: MoveId) =>
    setPicks((p) => (p.includes(m) ? p.filter((x) => x !== m) : p.length >= PARAMS.moves.picksPerMonth ? [p[1], m] : [...p, m]));

  const end = () => {
    const d: Decision = { moves: picks };
    if (turn.sheets) d.sheet = sheet ?? -1;
    if (turn.event?.choices && (eventChoice === 'A' || eventChoice === 'B')) d.event = eventChoice;
    onCommit(d, turn);
  };

  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const n = Number(e.key);
      if (n >= 1 && n <= turn.offers.length) toggle(turn.offers[n - 1]);
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) end();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (needSheet) return <PitchScreen s={s} turn={turn} onChoose={setSheet} />;

  return (
    <div>
      <Dashboard s={s} run={run} turn={turn} picks={picks} toggle={toggle} onEnd={end} onQuit={onQuit} />
      {needEvent && turn.event && <EventModal turn={turn} onChoose={setEventChoice} />}
    </div>
  );
}

function EventModal({ turn, onChoose }: { turn: Turn; onChoose: (c: Choice | 'none') => void }) {
  const ev = turn.event!;
  return (
    <Modal title={ev.title} label={`Event: ${ev.title}`}>
      <p className="text-dim">{ev.text}</p>
      <div className="mt-4 grid gap-2">
        {ev.choices ? (
          (['A', 'B'] as const).map((c) => (
            <button key={c} data-testid={`event-${c}`} onClick={() => onChoose(c)} className="rounded-md border border-line bg-panel2 p-3 text-left text-sm hover:border-accent">
              <span className="num mr-2 text-accent">{c}</span>
              {ev.choices![c]}
            </button>
          ))
        ) : (
          <EventNoChoice turn={turn} onOk={() => onChoose('none')} />
        )}
      </div>
    </Modal>
  );
}

function EventNoChoice({ turn, onOk }: { turn: Turn; onOk: () => void }) {
  const label = turn.event ? EVENT_LABEL(turn) : '';
  return (
    <>
      <div className="rounded-md border border-line bg-panel2 p-3 text-sm">{label}</div>
      <Button onClick={onOk} testId="event-ok" className="mt-2">Continue</Button>
    </>
  );
}

const EVENT_LABEL = (turn: Turn) => EVENT_BY_ID[turn.event!.id].A.label;

function Dashboard({ s, run, turn, picks, toggle, onEnd, onQuit }: {
  s: GameState; run: SavedRun; turn: Turn; picks: MoveId[]; toggle: (m: MoveId) => void; onEnd: () => void; onQuit: () => void;
}) {
  const base = project(s);
  const withPicks = project(s, picks);
  const mrr = mrrOf(s);
  const gm = grossMarginNow(s, s.month);
  const cacEff = cacEffective(s, s.month);
  const ltv = base.churn > 0 ? (s.arpu * gm) / base.churn : Infinity;
  const last = s.history[s.history.length - 1];
  const cacBlended = last && last.cacBlended > 0 ? last.cacBlended : cacEff;
  const payback = cacBlended / (s.arpu * gm);
  const bm = burnMultiple(s);
  const G = growthRatio(s);
  const mQ = qualityMult(s.quality);
  const statuses = statusChips(s);

  return (
    <div className="grid gap-4">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-sm text-dim">{s.company.name} · {run.mode === 'daily' ? 'Daily run' : 'Practice'}</div>
            <div className="num text-xl" data-testid="month">Month {s.month} of {PARAMS.months}</div>
          </div>
          <Runway value={withPicks.runway} tip={`Runway = cash / monthly cash burn\n= ${usd(s.cash)} / ${usd(withPicks.runwayBurn)}\nCash burn = net burn + debt service + prepaid revenue already collected.\nIncludes the moves you have picked.`} />
          <div className="grid grid-cols-3 gap-4 sm:gap-8">
            <Num label="Cash" value={usd(s.cash)} tip={`Cash in the bank at the start of month ${s.month}.`} />
            <Num label="MRR" value={usd(mrr)} tip={`MRR = customers x price + enterprise\n= ${Math.round(s.customers)} x ${usd(s.arpu)} + ${usd(s.enterpriseMrr)}`} />
            <Num label="Net burn" value={usd(withPicks.netBurn)} className={withPicks.netBurn > 0 ? '' : 'text-accent'} tip={`Net burn = opex + COGS - MRR\nThis month, with your picked moves and no luck.`} />
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Panel title="Cash and MRR">
          <CashChart history={s.history} />
        </Panel>
        <Panel title="Unit economics">
          <div className="grid grid-cols-2 gap-3">
            <Num label="Paid CAC" value={usd(cacEff)} tip={`CAC = base CAC x (1 + ads / $50k)\n= ${usd(s.cacBase)} x (1 + ${usd(s.adSpend)} / $50k)`} />
            <Num label="LTV" value={Number.isFinite(ltv) ? usd(ltv) : '∞'} tip={`LTV = price x gross margin / churn\n= ${usd(s.arpu)} x ${pct(gm, 0)} / ${pct(base.churn, 2)}`} />
            <Num label="LTV : CAC" value={Number.isFinite(ltv) ? (ltv / cacBlended).toFixed(1) : '∞'} className={ltv / cacBlended >= 3 ? 'text-accent' : ''} tip={`LTV / blended CAC. Blended CAC counts ads plus sales and marketing payroll: ${usd(cacBlended)}`} />
            <Num label="Payback" value={`${months(payback)} mo`} tip={`Payback = blended CAC / (price x gross margin)\n= ${usd(cacBlended)} / ${usd(s.arpu * gm)}`} />
            <Num label="Churn" value={pct(base.churn, 2)} tip={`Churn = base ${pct(s.baseChurn, 2)} x (1.5 - quality/100) x price factor x shocks\nQuality ${s.quality}, price ${(s.arpu / s.arpuRef).toFixed(2)}x of start`} />
            <Num label="Gross margin" value={pct(gm, 0)} tip="Hosting, support and payment fees are the rest." />
            <Num label="Burn multiple" value={Number.isFinite(bm) ? bm.toFixed(1) : 'n/a'} tip="Net burn over the last 3 months / net new MRR over those months. Under 2 is good. n/a means MRR did not grow." />
            <Num label="3-month growth" value={`${G.toFixed(2)}x`} tip="G = MRR now / MRR 3 months ago. Investors gate on this." />
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Panel title="Team and product">
          <ul className="grid gap-1 text-sm">
            <Row k="Founders" v={`${s.founders} ${s.foundersCut ? '(unpaid)' : `at ${usd(s.founderSalary)}`}`} />
            <Row k="Engineers" v={`${headcount(s, 'engineer')} (${ramped(s, 'engineer', s.month)} ramped)`} />
            <Row k="Sales reps" v={`${headcount(s, 'rep')} (${ramped(s, 'rep', s.month)} ramped)`} />
            <Row k="Marketers" v={String(headcount(s, 'marketer'))} />
            <Row k="Ad spend" v={`${usd(s.adSpend)}/mo`} />
            <Row k="Price" v={`${usd(s.arpu)}/mo`} />
            <Row k="Customers" v={Math.round(s.customers).toString()} />
            <Row k="Product quality" v={`${Math.round(s.quality)}/100 (conversion x${mQ.toFixed(2)})`} />
            <Row k="You own" v={pct(ownershipOf(s), 1)} />
          </ul>
          {statuses.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {statuses.map((x) => (
                <span key={x} className="rounded border border-line px-2 py-0.5 text-xs text-dim">{x}</span>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Pick up to 2 moves" right={<span className="text-xs text-dim">Keys 1 to 4, Enter to end the month</span>}>
          <div className="grid gap-3 sm:grid-cols-2">
            {turn.offers.map((m, i) => (
              <MoveCard key={m} s={s} id={m} index={i} picked={picks.includes(m)} others={picks.filter((x) => x !== m)} onToggle={() => toggle(m)} />
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button onClick={onQuit} className="text-xs text-dim hover:text-danger">Abandon run</button>
            <div className="flex items-center gap-3">
              <span className="text-sm text-dim">{picks.length === 0 ? 'No moves picked' : picks.map((p) => MOVES[p].name).join(' + ')}</span>
              <Button onClick={onEnd} testId="end-month">End month {s.month}</Button>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

const ownershipOf = (s: GameState) => ownership(s.captable, 'founders');

function Row({ k, v }: { k: string; v: string }) {
  return (
    <li className="flex justify-between gap-3 border-b border-line/60 py-1 last:border-0">
      <span className="text-dim">{k}</span>
      <span className="num text-right">{v}</span>
    </li>
  );
}

function statusChips(s: GameState): string[] {
  const out: string[] = [];
  if (s.round) out.push(`Raising: term sheets in month ${s.round.closeMonth}`);
  if (s.debt && s.debt.balance > 0) out.push(`Debt ${usd(s.debt.balance)} at ${Math.round(s.debt.rate * 100)}%`);
  if (s.complianceDelayed) out.push('Compliance delayed');
  if (s.cooldownUntil > s.month) out.push(`Investors cool until month ${s.cooldownUntil}`);
  const seen = new Set<string>();
  for (const e of s.effects) {
    if (e.until < s.month || seen.has(e.source)) continue;
    seen.add(e.source);
    out.push(`${e.source} until month ${e.until}`);
  }
  return out;
}

function MoveCard({ s, id, index, picked, others, onToggle }: { s: GameState; id: MoveId; index: number; picked: boolean; others: MoveId[]; onToggle: () => void }) {
  const m = MOVES[id];
  const p = previewMove(s, id, others);
  const burnDelta = p.steadyBurnDelta;
  const oneOff = p.after.runwayBurn - p.before.runwayBurn - burnDelta;
  const lines: string[] = [];
  if (Math.abs(burnDelta) >= 1) lines.push(`${burnDelta > 0 ? '+' : '-'}${usd(Math.abs(burnDelta))} burn per month`);
  if (Math.abs(oneOff) >= 1) lines.push(`${oneOff > 0 ? '' : '-'}${usd(Math.abs(oneOff))} this month`);
  const dNew = p.after.newCustomers - p.before.newCustomers;
  if (Math.abs(dNew) >= 0.05) lines.push(`${dNew > 0 ? '+' : ''}${dNew.toFixed(1)} new customers this month`);
  const runwayLine = `Runway ${months(p.before.runway)} → ${months(p.after.runway)} months`;
  return (
    <button
      onClick={onToggle}
      aria-pressed={picked}
      data-testid={`move-${id}`}
      className={`rounded-lg border p-3 text-left transition ${picked ? 'border-accent bg-accent/10' : 'border-line bg-panel2 hover:border-dim'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="font-semibold">{m.name}</div>
        <kbd className="num rounded border border-line px-1.5 text-xs text-dim">{index + 1}</kbd>
      </div>
      <div className="mt-1 text-xs text-dim">{m.cost}</div>
      <div className="mt-1 text-sm">{m.effect}</div>
      <div className="num mt-2 text-xs text-dim">
        {[...lines, runwayLine].map((l) => (
          <div key={l}>{l}</div>
        ))}
      </div>
      <div className="mt-2 text-[11px] italic text-dim">{m.lesson}</div>
    </button>
  );
}

function MonthReport({ report, onClose }: { report: Report; onClose: () => void }) {
  const { prev, next } = report;
  const rec = next.history[next.history.length - 1];
  const prevRec = prev.history[prev.history.length - 1];
  const prevChurn = prevRec?.churnRate;
  const lines: string[] = [];
  if (rec) {
    lines.push(`${rec.newCustomers.toFixed(1)} customers joined and ${rec.churned.toFixed(1)} left.`);
    if (prevChurn !== undefined && Math.abs(rec.churnRate - prevChurn) >= 0.002) {
      const why = next.log.some((l) => l.startsWith('Price up')) || prev.effects.some((e) => e.source === 'Price rise')
        ? ' because you raised prices'
        : rec.quality < (prevRec?.quality ?? rec.quality) ? ' as product quality slipped' : '';
      lines.push(`Churn ${rec.churnRate > prevChurn ? 'rose' : 'fell'} to ${pct(rec.churnRate, 2)} from ${pct(prevChurn, 2)}${why}.`);
    }
  }
  const items: Array<[string, string, string]> = rec
    ? [
        ['Cash', usd(rec.cashStart), usd(rec.cashEnd)],
        ['MRR', usd(prevRec ? prevRec.mrr : rec.mrr), usd(mrrOf(next))],
        ['Customers', String(Math.round(prev.customers)), String(Math.round(next.customers))],
        ['Quality', String(Math.round(prev.quality)), String(Math.round(next.quality))],
        ['Net burn', prevRec ? usd(prevRec.netBurn) : '-', usd(rec.netBurn)],
      ]
    : [];
  const title = next.over
    ? next.outcome === 'dead' ? `Month ${prev.month}: out of cash` : next.outcome === 'acquired' ? `Month ${prev.month}: sold` : 'Month 36: you made it'
    : `Month ${prev.month} report`;
  return (
    <Modal title={title}>
      {items.length > 0 && (
        <table className="w-full text-sm">
          <tbody>
            {items.map(([k, a, b]) => (
              <tr key={k} className="border-b border-line/60">
                <td className="py-1 text-dim">{k}</td>
                <td className="num py-1 text-right text-dim">{a}</td>
                <td className="num px-2 py-1 text-center text-dim">→</td>
                <td className="num py-1 text-right">{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <ul className="mt-3 grid gap-1 text-sm">
        {[...next.log, ...lines].map((l, i) => (
          <li key={i} className="flex gap-2"><span className="text-accent" aria-hidden="true">›</span>{l}</li>
        ))}
      </ul>
      <Button onClick={onClose} className="mt-4" testId="continue">{next.over ? 'See the result' : 'Continue'}</Button>
    </Modal>
  );
}
