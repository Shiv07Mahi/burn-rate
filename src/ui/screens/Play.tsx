import { useEffect, useMemo, useState } from 'react';
import {
  CHALLENGES, DEFAULT_CONFIG, ERAS, EVENT_BY_ID, LEVEL_BY_ID, MODES, MOVES, PARAMS, gameMonths, type LevelDef, SECTORS, TRAITS, TRAIT_LABEL, beginTurn, founderPayout, rivalName, voteChance, waterfall, burnMultiple, cacEffective, grossMarginNow, growthRatio, headcount, marketBar, mrrOf, ownership,
  playGame, previewMove, project, qualityMult, ramped, resolve, type Choice, type Decision, type GameState, type MoveId, type MovePreview, type Turn,
} from '../../engine';
import { CashChart } from '../components/Charts';
import { Advisor, Briefing, Glossary, MOVE_HINTS, markBriefed } from '../components/Learn';
import { Button, Frame, Fuse, Meter, Modal, MonthPips, Num, useTween } from '../components/ui';
import { months, pct, usd } from '../format';
import { OfficeScene, SpriteIcon } from '../pixel/scenes';
import { COIN, ICONS, MOVE_ICON } from '../pixel/sprites';
import { sfx } from '../sound';
import type { SavedRun } from '../storage';
import { EndScreen } from './End';
import { PitchScreen } from './Pitch';

interface Report {
  prev: GameState;
  next: GameState;
  previews: Array<{ id: MoveId; p: MovePreview }>;
}

export function PlayScreen({ run, onDecide, onQuit, onHistory, onPractice, onExpert, onLevel, onCampaign }: {
  run: SavedRun; onDecide: (d: Decision) => void; onQuit: () => void; onHistory: () => void; onPractice: () => void; onExpert: () => void;
  onLevel: (id: string) => void; onCampaign: () => void;
}) {
  const played = useMemo(() => playGame(run.seed, run.decisions, run.config ?? DEFAULT_CONFIG), [run]);
  const s = played.final;
  const [report, setReport] = useState<Report | null>(null);
  const [briefing, setBriefing] = useState(false);
  const [glossary, setGlossary] = useState(false);
  const [card, setCard] = useState<string | null>(null);
  useEffect(() => {
    if (!card) return;
    const id = window.setTimeout(() => setCard(null), 1150);
    return () => window.clearTimeout(id);
  }, [card]);

  if (s.over && !report) {
    return <EndScreen run={run} played={played} onHistory={onHistory} onPractice={onPractice} onHome={onQuit} onExpert={onExpert} onLevel={onLevel} onCampaign={onCampaign} />;
  }

  const commit = (d: Decision, turn: Turn) => {
    const previews = d.moves.map((id) => ({ id, p: previewMove(s, id, d.moves.filter((x) => x !== id)) }));
    const next = resolve(s, d, turn);
    setReport({ prev: s, next, previews });
    if (next.over) sfx(next.outcome === 'dead' || next.outcome === 'fired' ? 'die' : 'win');
    else if (next.log.some((l) => l.startsWith('Raised'))) sfx('coin');
    else sfx('end');
    onDecide(d);
  };

  const endBriefing = () => {
    markBriefed();
    setBriefing(false);
  };

  return (
    <>
      {!s.over && (
        <TurnView key={`${run.seed}-${s.month}`} s={s} run={run} onCommit={commit} onQuit={onQuit} blocked={briefing || glossary || !!report}
          onHelp={() => setGlossary(true)} onBriefing={() => setBriefing(true)} />
      )}
      {report && <MonthReport report={report} onClose={() => { setReport(null); if (!report.next.over) setCard(monthTitle(report.next)); }} />}
      {card && (
        <div className="month-card" aria-hidden="true">
          <div className="text-center">
            <div className="pix text-xs uppercase text-dim">{s.company.name}</div>
            <div className="display text-6xl sm:text-7xl">{card}</div>
          </div>
        </div>
      )}
      {briefing && !report && <Briefing onDone={endBriefing} />}
      {glossary && <Glossary onClose={() => setGlossary(false)} />}
    </>
  );
}

function TurnView({ s, run, onCommit, onQuit, blocked, onHelp, onBriefing }: {
  s: GameState; run: SavedRun; onCommit: (d: Decision, t: Turn) => void; onQuit: () => void; blocked: boolean; onHelp: () => void; onBriefing: () => void;
}) {
  const turn = useMemo(() => beginTurn(s), [s]);
  const [sheet, setSheet] = useState<number | undefined>(undefined);
  const [ask, setAsk] = useState<number | undefined>(undefined);
  const [exitSeen, setExitSeen] = useState(false);
  const [eventChoice, setEventChoice] = useState<Choice | 'none' | undefined>(undefined);
  const [picks, setPicks] = useState<MoveId[]>([]);

  const needSheet = !!turn.sheets && sheet === undefined;
  const needEvent = !needSheet && !!turn.event && eventChoice === undefined;
  const needExit = !needSheet && !needEvent && !!turn.exitOffer && !exitSeen;
  const ready = !needSheet && !needEvent && !needExit && !blocked;

  const toggle = (m: MoveId) => {
    sfx('select');
    setPicks((p) => (p.includes(m) ? p.filter((x) => x !== m) : p.length >= PARAMS.moves.picksPerMonth ? [p[1], m] : [...p, m]));
  };

  const end = (sell = false) => {
    const d: Decision = { moves: sell ? [] : picks };
    if (turn.sheets) d.sheet = sheet ?? -1;
    if (ask !== undefined) d.ask = ask;
    if (sell) d.exit = true;
    if (turn.event?.choices && (eventChoice === 'A' || eventChoice === 'B')) d.event = eventChoice;
    onCommit(d, turn);
  };

  useEffect(() => {
    if (needEvent && !blocked) sfx('alert');
  }, [needEvent, blocked]);

  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const n = Number(e.key);
      if (n >= 1 && n <= turn.offers.length) toggle(turn.offers[n - 1]);
      if (e.key === '?') onHelp();
      if (e.key === 'Enter') {
        // Enter ends the month, also when a move card has focus, as the hint says.
        const onCard = e.target instanceof HTMLElement && !!e.target.closest('[data-testid^="move-"]');
        if (onCard) e.preventDefault();
        if (onCard || !(e.target instanceof HTMLButtonElement)) end();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (needSheet && !blocked) return <PitchScreen s={s} turn={turn} onChoose={(i, a) => { setAsk(a); setSheet(i); }} />;

  return (
    <div>
      <Dashboard s={s} run={run} turn={turn} picks={picks} toggle={toggle} onEnd={() => end()} onQuit={onQuit} onHelp={onHelp} onBriefing={onBriefing} />
      {needEvent && !blocked && turn.event && <EventModal turn={turn} onChoose={setEventChoice} />}
      {needExit && !blocked && turn.exitOffer && <ExitModal s={s} turn={turn} onSell={() => end(true)} onDecline={() => setExitSeen(true)} />}
    </div>
  );
}

function monthTitle(s: GameState): string {
  const total = gameMonths(s.config);
  const left = total - s.month + 1;
  if (s.month === total) return 'FINAL MONTH';
  if (s.board && s.board.deadline === s.month) return `MONTH ${s.month} · BOARD MEETING`;
  return left <= 3 ? `MONTH ${s.month} · ${left} TO GO` : `MONTH ${s.month}`;
}

function ExitModal({ s, turn, onSell, onDecline }: { s: GameState; turn: Turn; onSell: () => void; onDecline: () => void }) {
  const x = turn.exitOffer!;
  const take = founderPayout(waterfall(s.captable, x.value, s.debt?.balance ?? 0));
  return (
    <Modal title={`${x.buyer} wants to buy you`} label="Exit offer" kicker="Exit offer" tone="accent">
      <p className="text-dim">They offer <b className="num text-fg">{x.multiple}x</b> your yearly revenue. Selling ends the game today.</p>
      <dl className="num mt-4 grid grid-cols-2 gap-y-2 text-sm">
        <dt className="text-dim">Price</dt><dd className="text-right text-xl text-accent">{usd(x.value)}</dd>
        <dt className="text-dim">You take home</dt><dd className="text-right text-xl">{usd(take)}</dd>
        <dt className="text-dim">Months left</dt><dd className="text-right">{gameMonths(s.config) - s.month + 1}</dd>
      </dl>
      <p className="mt-3 text-xs text-dim">Investors with a preference are paid first, so you take home less than your stake times the price. Saying no keeps the game going. Another buyer may come in 3 months, or may not.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={onSell} testId="exit-sell">Sell for {usd(x.value)}</Button>
        <Button kind="ghost" onClick={onDecline} testId="exit-decline">Keep building</Button>
      </div>
    </Modal>
  );
}

const GOOD_EVENTS = new Set(['viral_week', 'press_feature', 'hot_market', 'acquisition_offer', 'hiring_cools', 'referral_wave', 'big_logo_pilot']);

function EventModal({ turn, onChoose }: { turn: Turn; onChoose: (c: Choice | 'none') => void }) {
  const ev = turn.event!;
  const good = GOOD_EVENTS.has(ev.id);
  // A and B on the keyboard pick a side, like 1 to 4 pick moves.
  useEffect(() => {
    if (!ev.choices) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      if (k === 'A' || k === 'B') onChoose(k);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ev.choices, onChoose]);
  return (
    <Modal title={ev.title} label={`Event: ${ev.title}`} kicker={good ? 'Opportunity' : 'Breaking'} tone={good ? 'accent' : 'fire'}>
      <p className="text-dim">{ev.text}</p>
      <div className="mt-5 grid gap-3">
        {ev.choices ? (
          (['A', 'B'] as const).map((c) => (
            <button key={c} data-testid={`event-${c}`} onClick={() => onChoose(c)} className="frame flex items-start gap-3 p-3 text-left text-sm hover:bg-panel2">
              <kbd className="display bg-panel2 px-2 text-lg text-accent">{c}</kbd>
              <span className="pt-0.5">{ev.choices![c]}</span>
            </button>
          ))
        ) : (
          <>
            <div className="frame p-3 text-sm">{EVENT_BY_ID[ev.id].A.label}</div>
            <Button onClick={() => onChoose('none')} testId="event-ok" className="mt-1 justify-self-start" autoFocus>Continue</Button>
          </>
        )}
      </div>
    </Modal>
  );
}

function Dashboard({ s, run, turn, picks, toggle, onEnd, onQuit, onHelp, onBriefing }: {
  s: GameState; run: SavedRun; turn: Turn; picks: MoveId[]; toggle: (m: MoveId) => void; onEnd: () => void; onQuit: () => void; onHelp: () => void; onBriefing: () => void;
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
  const cash = useTween(s.cash);
  const mrrT = useTween(mrr);
  const moraleTone = s.morale >= 70 ? 'accent' : s.morale >= 40 ? 'warn' : 'danger';
  const statuses = statusChips(s);
  const total = gameMonths(s.config);
  const level = s.config.level ? LEVEL_BY_ID[s.config.level] : undefined;
  // On phones, each new month starts back at the top, so the stats and cards are in view.
  useEffect(() => {
    if (s.month > 1 && window.innerWidth < 1024) window.scrollTo({ top: 0 });
  }, [s.month]);

  return (
    <div className="grid gap-5 pb-24 lg:pb-0">
      <Frame>
        <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr_1.4fr] lg:items-end">
          <div className="min-w-0">
            <div className="pix flex flex-wrap gap-x-2 text-[10px] uppercase text-dim">
              <span className={level ? 'text-warn' : ''}>{level ? `Level ${level.n} · ${level.name}` : run.mode === 'daily' ? 'Daily run' : run.mode === 'weekly' ? 'Weekly crisis' : run.mode === 'challenge' ? 'Challenge' : 'Practice'}</span>
              <span className="text-cyan">{MODES[s.config.mode].name} · {MODES[s.config.mode].title}</span>
              <span className={s.config.era === 'normal' ? '' : s.config.era === 'boom' ? 'text-accent' : 'text-fire'} title={ERAS[s.config.era].blurb}>{ERAS[s.config.era].name}</span>
              <span title={SECTORS[s.config.sector ?? 'saas'].blurb}>{SECTORS[s.config.sector ?? 'saas'].name}</span>
              {s.trait !== 'none' && <span className="text-warn" title={TRAITS[s.trait].blurb}>{TRAITS[s.trait].name}</span>}
              {s.config.challenge && <span className="text-fire">{CHALLENGES.find((c) => c.id === s.config.challenge)?.name}</span>}
            </div>
            <div className="display truncate text-2xl">{s.company.name}</div>
            <div className="num mb-2 text-sm text-dim" data-testid="month">Month {s.month} of {total}</div>
            <MonthPips month={s.month} total={total} history={s.history} />
          </div>
          <Fuse runway={withPicks.runway} tip={`Months of cash left at this month's burn, including the moves you picked.\nRunway = cash / monthly burn = ${usd(s.cash)} / ${usd(withPicks.runwayBurn)}`} />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Num label="Cash" value={usd(cash)} tip="Money in the bank at the start of this month." />
            <Num label="MRR" value={usd(mrrT)} tip="What customers pay you every month." formula={`${Math.round(s.customers)} customers x ${usd(s.arpu)}${s.enterpriseMrr ? ` + ${usd(s.enterpriseMrr)} enterprise` : ''}`} />
            <Num label="Net burn" value={withPicks.netBurn > 0 ? usd(withPicks.netBurn) : 'Profit'} className={withPicks.netBurn > 0 ? 'text-fire' : 'text-accent'}
              tip="Money out minus money in, this month, with your picked moves." formula="opex + cost of revenue - MRR" />
            <div className="tip" tabIndex={0} aria-label={`Team morale ${s.morale} of 100`}>
              <div className="pix text-[10px] uppercase text-dim">Morale <span aria-hidden="true" className="text-line">?</span></div>
              <div className="num text-base sm:text-lg">{s.morale}</div>
              <Meter value={s.morale} label="Team morale" tone={moraleTone} />
              <div className="tip-body" role="tooltip">How the team feels. Under {PARAMS.morale.lowThreshold} the product slips a point a month. Under {PARAMS.morale.quitThreshold} people start quitting. Above {PARAMS.morale.highThreshold} the team ships faster.</div>
            </div>
          </div>
        </div>
        {level && <GoalBar level={level} s={s} />}
      </Frame>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_1fr]">
        <div className="grid content-start gap-5">
          <Frame className="p-0">
            <OfficeScene s={s} netBurn={withPicks.netBurn} mrr={mrr} runway={withPicks.runway} />
          </Frame>
          <Frame>
            <Advisor s={s} turn={turn} />
          </Frame>
          {s.board && <BoardPanel s={s} meeting={!!turn.boardMeeting} />}
          {s.rival && <RivalPanel s={s} />}
          {s.hires.length > 0 && <TeamPanel s={s} />}
          {s.foundersCut && (
            <Frame title="Founders without pay" hot="fire">
              <p className="text-sm">Your savings: <b className="num">{usd(s.savings)}</b>, shrinking by {usd(PARAMS.founders.livingCost * s.founders)} a month. Unpaid for {s.unpaidMonths} month{s.unpaidMonths === 1 ? '' : 's'}.</p>
              <p className="mt-1 text-xs text-dim">{s.founders >= 2 ? `Your co-founder walks out after ${PARAMS.founders.cofounderLeavesAfter} months without pay.` : 'When your savings run out, you go back on salary whether you like it or not.'}</p>
            </Frame>
          )}
          {statuses.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {statuses.map((x) => <span key={x} className="pix bg-panel2 px-2 py-1 text-[10px] uppercase text-dim">{x}</span>)}
            </div>
          )}
        </div>

        <Frame className="order-first lg:order-none" title="Your move · pick up to 2" right={<button onClick={onHelp} className="pix text-[10px] uppercase text-cyan hover:underline" data-testid="open-glossary">What do these words mean?</button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            {turn.offers.map((m, i) => (
              <MoveCard key={m} s={s} id={m} index={i} picked={picks.includes(m)} others={picks.filter((x) => x !== m)} onToggle={() => toggle(m)} explain={MODES[s.config.mode].explain} />
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t-2 border-line pt-4">
            <div className="min-w-0 text-sm text-dim">
              {picks.length === 0 ? 'No moves picked. Doing nothing is allowed.' : picks.map((p) => MOVES[p].name).join(' + ')}
              <div className="pix mt-1 hidden text-[10px] uppercase text-line sm:block">Keys 1 to 4 pick · Enter ends the month · ? for words</div>
            </div>
            <Button onClick={onEnd} testId="end-month" kind="fire">End month {s.month} ▸</Button>
          </div>
        </Frame>
      </div>

      <div className="phone-bar fixed inset-x-0 bottom-0 z-30 border-t-4 border-line bg-ink/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="pix text-[10px] uppercase text-dim">Runway · {picks.length} of 2 picked</div>
            <div className={`num text-lg ${withPicks.runway < 6 ? 'text-danger' : withPicks.runway < 12 ? 'text-warn' : 'text-accent'}`}>
              {Number.isFinite(withPicks.runway) ? `${months(withPicks.runway)} months` : 'Profitable'}
            </div>
          </div>
          <Button onClick={onEnd} testId="end-month-bar" kind="fire" className="shrink-0">End month {s.month} ▸</Button>
        </div>
      </div>

      <details className="frame group p-4" open={typeof window !== 'undefined' && window.innerWidth >= 1024}>
        <summary className="pix cursor-pointer list-none text-[11px] uppercase text-dim">
          <span className="text-cyan group-open:hidden">▸ Show</span><span className="hidden text-cyan group-open:inline">▾ Hide</span> the numbers: chart, unit economics, team
        </summary>
        <div className="mt-4 grid gap-5 lg:grid-cols-[2fr_1fr_1fr]">
          <div>
            <div className="pix mb-2 text-[10px] uppercase text-dim">Cash and MRR</div>
            <CashChart history={s.history} />
          </div>
          <div className="grid grid-cols-2 content-start gap-3">
            <Num label="Paid CAC" value={usd(cacEff)} tip="What it costs in ads to win one customer. It rises as you spend more." formula={`${usd(s.cacBase)} x (1 + ${usd(s.adSpend)} / $50k)`} />
            <Num label="LTV" value={Number.isFinite(ltv) ? usd(ltv) : '∞'} tip="What a customer pays you, after costs, before they leave." formula={`${usd(s.arpu)} x ${pct(gm, 0)} / ${pct(base.churn, 2)}`} />
            <Num label="LTV : CAC" value={Number.isFinite(ltv) ? (ltv / cacBlended).toFixed(1) : '∞'} className={ltv / cacBlended >= 3 ? 'text-accent' : ''} tip="Above 3 means spending on growth pays for itself." formula={`blended CAC ${usd(cacBlended)}`} />
            <Num label="Payback" value={`${months(payback)} mo`} tip="Months until a new customer has paid back what it cost to win." formula={`${usd(cacBlended)} / ${usd(s.arpu * gm)}`} />
            <Num label="Churn" value={pct(base.churn, 2)} tip={`Share of customers who leave each month. Quality ${Math.round(s.quality)} vs the market's bar of ${marketBar(s.month)}.`} formula="base x (1.5 - quality/100) x price x market gap" />
            <Num label="Margin" value={pct(gm, 0)} tip="What's left of each dollar of revenue after hosting, support and payment fees." />
            <Num label="Burn multiple" value={Number.isFinite(bm) ? bm.toFixed(1) : 'n/a'} tip="Dollars burned for each new dollar of MRR. Under 2 is efficient. n/a means MRR did not grow." />
            <Num label="3-mo growth" value={`${G.toFixed(2)}x`} tip="MRR now divided by MRR 3 months ago. Investors gate on it." />
          </div>
          <ul className="grid content-start gap-1 text-sm">
            <Row k="Founders" v={`${s.founders} ${s.foundersCut ? '(unpaid)' : `at ${usd(s.founderSalary)}`}`} />
            <Row k="Your savings" v={usd(s.savings)} />
            <Row k="Engineers" v={`${headcount(s, 'engineer')} (${ramped(s, 'engineer', s.month)} ramped)`} />
            <Row k="Sales reps" v={`${headcount(s, 'rep')} (${ramped(s, 'rep', s.month)} ramped)`} />
            <Row k="Marketers" v={String(headcount(s, 'marketer'))} />
            <Row k="Ad spend" v={`${usd(s.adSpend)}/mo`} />
            <Row k="Price" v={`${usd(s.arpu)}/mo`} />
            <Row k="Quality" v={`${Math.round(s.quality)} · bar ${marketBar(s.month)} · x${qualityMult(s.quality).toFixed(2)}`} />
            <Row k="You own" v={pct(ownership(s.captable, 'founders'), 1)} />
          </ul>
        </div>
      </details>

      <div className="flex flex-wrap justify-between gap-3">
        <button onClick={onBriefing} className="pix text-[10px] uppercase text-dim hover:text-cyan">How to play</button>
        <button onClick={onQuit} className="pix text-[10px] uppercase text-dim hover:text-danger">Abandon run</button>
      </div>
    </div>
  );
}

/** A campaign level's goal and star targets, with live progress. */
function GoalBar({ level, s }: { level: LevelDef; s: GameState }) {
  const t = level.track(s);
  const frac = t.kind === 'yes' ? t.value : t.target > 0 ? Math.min(1, t.value / t.target) : 0;
  const done = frac >= 1;
  const fmt = (x: number) => (t.kind === 'usd' ? usd(x) : t.kind === 'pct' ? pct(x, 0) : String(Math.round(x)));
  const monthsLeft = gameMonths(s.config) - s.month + 1;
  return (
    <div className="goal-bar mt-4 grid gap-3 border-t-2 border-line pt-3 md:grid-cols-[1.2fr_1fr] md:items-center" data-testid="goal-bar">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="pix text-[10px] uppercase text-warn">★ Goal · {level.goal.text}</span>
          <span className={`num text-sm ${done ? 'text-accent' : 'text-fg'}`}>
            {t.kind === 'yes' ? (done ? 'Done ✓' : 'Not yet') : `${t.label}: ${fmt(t.value)} / ${fmt(t.target)}`}
          </span>
        </div>
        <div className="mt-1.5 h-3 bg-panel2" role="meter" aria-label={`Goal progress ${Math.round(frac * 100)}%`} aria-valuenow={Math.round(frac * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className={`h-3 transition-[width] duration-500 ${done ? 'bg-accent' : 'bg-warn'}`} style={{ width: `${Math.max(2, frac * 100)}%` }} />
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-dim">
        {level.stars.map((x, i) => <li key={x.text}><span className="text-warn" aria-hidden="true">{'★'.repeat(i + 2)}</span> {x.text}</li>)}
        <li className="pix text-[10px] uppercase text-cyan">{monthsLeft === 1 ? 'Final month' : `${monthsLeft} months left`}</li>
      </ul>
    </div>
  );
}

function BoardPanel({ s, meeting }: { s: GameState; meeting: boolean }) {
  const b = s.board!;
  const mrr = mrrOf(s);
  const prog = Math.min(100, (mrr / b.target) * 100);
  return (
    <Frame title={meeting ? 'Board meeting this month' : 'Your board'} hot={meeting ? (mrr >= b.target ? 'accent' : 'fire') : undefined}>
      <div className="grid gap-3 text-sm">
        <div>
          <div className="flex justify-between"><span className="text-dim">MRR target by month {b.deadline}</span><span className="num">{usd(mrr)} / {usd(b.target)}</span></div>
          <Meter value={prog} label="Progress to the board's target" tone={prog >= 100 ? 'accent' : prog >= 70 ? 'warn' : 'danger'} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-dim">Strikes</span>
          <span className="flex gap-1" aria-label={`${b.strikes} of ${PARAMS.board.strikesToFire} strikes`}>
            {Array.from({ length: PARAMS.board.strikesToFire }, (_, i) => <span key={i} className={`h-3 w-6 ${i < b.strikes ? 'bg-danger' : 'bg-panel2'}`} />)}
          </span>
        </div>
        <div>
          <div className="flex justify-between"><span className="text-dim">Confidence: the chance they approve a big move</span><span className="num">{b.confidence}</span></div>
          <Meter value={b.confidence} label="Board confidence" tone={b.confidence >= 60 ? 'accent' : b.confidence >= 35 ? 'warn' : 'danger'} />
        </div>
        {meeting && <p className={mrr >= b.target ? 'text-accent' : 'text-fire'}>{mrr >= b.target ? 'You are on target. Ending the month earns their trust.' : `You are ${usd(b.target - mrr)} short. Ending the month as you are gives you a strike.`}</p>}
      </div>
    </Frame>
  );
}

function RivalPanel({ s }: { s: GameState }) {
  const r = s.rival!;
  const name = rivalName(s.seed);
  const you = Math.round(s.quality);
  const them = Math.round(r.quality);
  return (
    <Frame title={`Rival · ${name}`}>
      {r.over ? (
        <p className="text-sm text-accent">{r.outcome === 'dead' ? `${name} ran out of cash. The market is yours: +15% new customers.` : `${name} is out of the race. +15% new customers.`}</p>
      ) : (
        <div className="grid gap-2 text-sm">
          <div className="num grid grid-cols-3 gap-2 text-center">
            <div><div className="pix text-[10px] uppercase text-dim">Their MRR</div>{usd(mrrOf(r))}</div>
            <div><div className="pix text-[10px] uppercase text-dim">Quality</div><span className={you >= them ? 'text-accent' : 'text-fire'}>{you}</span> vs {them}</div>
            <div><div className="pix text-[10px] uppercase text-dim">Your share</div>x{s.competitionMult.toFixed(2)}</div>
          </div>
          <p className="text-xs text-dim">The better product wins more of the new signups. Your new customers are multiplied by your share.</p>
        </div>
      )}
      {s.rivalNews.length > 0 && (
        <ul className="mt-3 grid max-h-28 gap-1 overflow-y-auto border-t-2 border-line pt-2 text-xs text-dim">
          {[...s.rivalNews].reverse().slice(0, 5).map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}
    </Frame>
  );
}

function TeamPanel({ s }: { s: GameState }) {
  return (
    <Frame title={`Your team · ${s.hires.length}`}>
      <ul className="grid gap-1.5 text-sm">
        {s.hires.slice(-8).map((h, i) => {
          const t = TRAIT_LABEL[h.trait ?? 'steady'];
          const ramp = PARAMS.hireTraits[h.trait ?? 'steady'].ramp;
          const ready = s.month - h.hiredMonth >= ramp;
          return (
            <li key={`${h.name}-${h.hiredMonth}-${i}`} className="flex items-center justify-between gap-2" title={t.text}>
              <span className="truncate"><b>{h.name ?? 'Early hire'}</b> <span className="text-dim">· {h.role === 'rep' ? 'sales' : h.role}</span></span>
              <span className="flex shrink-0 items-center gap-2">
                <span className={`pix px-1.5 text-[10px] uppercase ${h.trait === 'tenx' || h.trait === 'closer' ? 'bg-warn text-ink' : h.trait === 'mentor' ? 'bg-accent text-ink' : h.trait === 'slow_burn' ? 'bg-cyan text-ink' : 'bg-panel2 text-dim'}`}>{t.name}</span>
                {!ready && <span className="pix text-[10px] uppercase text-dim">ramping</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </Frame>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <li className="flex justify-between gap-3 border-b-2 border-line/50 py-1 last:border-0">
      <span className="text-dim">{k}</span>
      <span className="num text-right">{v}</span>
    </li>
  );
}

function statusChips(s: GameState): string[] {
  const out: string[] = [];
  if (s.round) out.push(`Raising · sheets in month ${s.round.closeMonth}`);
  if (s.debt && s.debt.balance > 0) out.push(`Debt ${usd(s.debt.balance)} at ${Math.round(s.debt.rate * 100)}%`);
  if (s.complianceDelayed) out.push('Compliance delayed');
  if (s.cooldownUntil > s.month) out.push(`Investors cool until month ${s.cooldownUntil}`);
  const seen = new Set<string>();
  for (const e of s.effects) {
    if (e.until < s.month || seen.has(e.source)) continue;
    seen.add(e.source);
    out.push(`${e.source} to month ${e.until}`);
  }
  return out;
}

function previewLines(p: MovePreview): string[] {
  const lines: string[] = [];
  const burnDelta = p.steadyBurnDelta;
  const oneOff = p.after.runwayBurn - p.before.runwayBurn - burnDelta;
  if (Math.abs(burnDelta) >= 1) lines.push(`${burnDelta > 0 ? '+' : '-'}${usd(Math.abs(burnDelta))} burn a month`);
  if (Math.abs(oneOff) >= 1) lines.push(`${oneOff > 0 ? '' : '-'}${usd(Math.abs(oneOff))} one-off`);
  const dNew = p.after.newCustomers - p.before.newCustomers;
  if (Math.abs(dNew) >= 0.05) lines.push(`${dNew > 0 ? '+' : ''}${dNew.toFixed(1)} signups this month`);
  const dMrr = p.after.mrr - p.before.mrr;
  if (Math.abs(dMrr) >= 1) lines.push(`${dMrr > 0 ? '+' : '-'}${usd(Math.abs(dMrr))} MRR now`);
  return lines;
}

/** What kind of move a card is, for the coloured tag. */
const MOVE_KIND: Record<MoveId, { label: string; cls: string }> = {
  hire_engineer: { label: 'Product', cls: 'text-cyan' }, ship_feature: { label: 'Product', cls: 'text-cyan' }, cs_push: { label: 'Retention', cls: 'text-cyan' }, pivot: { label: 'Product', cls: 'text-cyan' },
  hire_rep: { label: 'Growth', cls: 'text-accent' }, hire_marketer: { label: 'Growth', cls: 'text-accent' }, boost_ads: { label: 'Growth', cls: 'text-accent' }, partnership: { label: 'Growth', cls: 'text-accent' }, enterprise: { label: 'Growth', cls: 'text-accent' },
  raise_price: { label: 'Pricing', cls: 'text-warn' }, cut_price: { label: 'Pricing', cls: 'text-warn' }, annual_plans: { label: 'Cash', cls: 'text-warn' },
  cut_ads: { label: 'Cost cut', cls: 'text-fire' }, cut_salaries: { label: 'Cost cut', cls: 'text-fire' }, restore_salaries: { label: 'Team', cls: 'text-fire' }, layoff: { label: 'Cost cut', cls: 'text-fire' },
  venture_debt: { label: 'Funding', cls: 'text-violet' }, pitch: { label: 'Funding', cls: 'text-violet' },
};

function MoveCard({ s, id, index, picked, others, onToggle, explain }: { s: GameState; id: MoveId; index: number; picked: boolean; others: MoveId[]; onToggle: () => void; explain: boolean }) {
  const m = MOVES[id];
  const vote = voteChance(s, id);
  const p = previewMove(s, id, others);
  const runwayDelta = p.after.runway - p.before.runway;
  const tone = !Number.isFinite(runwayDelta) || Math.abs(runwayDelta) < 0.05 ? 'text-dim' : runwayDelta > 0 ? 'text-accent' : 'text-fire';
  return (
    <button onClick={onToggle} aria-pressed={picked} data-testid={`move-${id}`}
      className={`frame relative p-3 text-left transition-transform ${picked ? 'frame-hot -translate-y-1 bg-panel2' : 'hover:-translate-y-0.5'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <SpriteIcon sprite={ICONS[MOVE_ICON[id]]} scale={3} />
          <div className="display text-lg leading-tight">{m.name}</div>
        </div>
        <kbd className="num bg-ink px-1.5 text-xs text-dim">{index + 1}</kbd>
      </div>
      <div className="pix mt-2 flex flex-wrap items-center gap-2 text-[10px] uppercase">
        <span className={`bg-ink px-1.5 ${MOVE_KIND[id]?.cls ?? 'text-dim'}`}>{MOVE_KIND[id]?.label ?? 'Move'}</span>
        <span className="text-dim">{m.cost}</span>
      </div>
      <div className="mt-1 text-sm">{m.effect}</div>
      <div className="num mt-2 grid gap-0.5 text-xs text-dim">
        {previewLines(p).map((l) => <div key={l}>{l}</div>)}
      </div>
      <div className={`runway-pill num mt-2 inline-flex items-center gap-2 bg-ink px-2 py-1 text-xs ${tone}`}>
        <span className="pix text-[10px] uppercase text-dim">Runway</span>
        {months(p.before.runway)} → {months(p.after.runway)}
        {Number.isFinite(runwayDelta) && Math.abs(runwayDelta) >= 0.05 && <b>{runwayDelta > 0 ? '+' : '−'}{months(Math.abs(runwayDelta))}</b>}
      </div>
      <div className="mt-2 text-[11px] italic text-dim">{m.lesson}</div>
      {explain && <div className="mt-2 border-l-2 border-cyan pl-2 text-[11px] text-cyan">{MOVE_HINTS[id]}</div>}
      {vote < 1 && <div className="pix mt-2 text-[10px] uppercase text-warn">Board vote · {Math.round(vote * 100)}% chance they approve</div>}
      {picked && <span className="pix absolute -right-1 -top-2 bg-accent px-1.5 text-[10px] uppercase text-ink">Picked</span>}
    </button>
  );
}

function MonthReport({ report, onClose }: { report: Report; onClose: () => void }) {
  const { prev, next, previews } = report;
  const rec = next.history[next.history.length - 1];
  const prevRec = prev.history[prev.history.length - 1];
  const raised = next.log.some((l) => l.startsWith('Raised'));
  const items: Array<[string, string, string, boolean | null]> = rec
    ? [
        ['Cash', usd(rec.cashStart), usd(rec.cashEnd), rec.cashEnd >= rec.cashStart],
        ['MRR', usd(mrrOf(prev)), usd(mrrOf(next)), mrrOf(next) >= mrrOf(prev)],
        ['Customers', String(Math.round(prev.customers)), String(Math.round(next.customers)), next.customers >= prev.customers],
        ['Quality', String(Math.round(prev.quality)), String(Math.round(next.quality)), next.quality >= prev.quality],
        ['Morale', String(prev.morale), String(next.morale), next.morale >= prev.morale],
      ]
    : [];
  const happened: string[] = [];
  if (rec) {
    happened.push(`${rec.newCustomers.toFixed(1)} customers joined and ${rec.churned.toFixed(1)} left (churn ${pct(rec.churnRate, 1)}).`);
    if (prevRec && Math.abs(rec.churnRate - prevRec.churnRate) >= 0.002) {
      const why = prev.effects.some((e) => e.source === 'Price rise' && e.from <= prev.month) || next.log.some((l) => l.startsWith('Price up'))
        ? ' after the price rise'
        : rec.quality < marketBar(rec.month) ? `: the product (${Math.round(rec.quality)}) is behind the market's bar (${marketBar(rec.month)})` : '';
      happened.push(`Churn ${rec.churnRate > prevRec.churnRate ? 'rose' : 'fell'} from ${pct(prevRec.churnRate, 1)}${why}.`);
    }
  }
  const title = next.over
    ? next.outcome === 'dead' ? `Month ${prev.month}: out of cash` : next.outcome === 'fired' ? `Month ${prev.month}: the board fired you` : next.outcome === 'acquired' ? `Month ${prev.month}: you sold` : next.outcome === 'ipo' ? `Month ${prev.month}: you rang the bell` : `Month ${prev.month}: you made it`
    : `Month ${prev.month} report`;
  return (
    <Modal title={title} kicker={next.over ? 'Game over' : 'End of month'} tone={next.over ? (next.outcome === 'dead' || next.outcome === 'fired' ? 'danger' : 'accent') : undefined}>
      {raised && (
        <div className="mb-4 flex items-center gap-2" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => <span key={i} className="rise" style={{ animationDelay: `${i * 60}ms` }}><SpriteIcon sprite={COIN} scale={3} /></span>)}
        </div>
      )}
      {items.length > 0 && (
        <table className="w-full text-sm">
          <tbody>
            {items.map(([k, a, b, up]) => (
              <tr key={k} className="border-b-2 border-line/50">
                <td className="pix py-1.5 text-[11px] uppercase text-dim">{k}</td>
                <td className="num py-1.5 text-right text-dim">{a}</td>
                <td className="num px-2 py-1.5 text-center text-line">→</td>
                <td className={`num py-1.5 text-right ${a === b ? '' : up ? 'text-accent' : 'text-fire'}`}>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {previews.length > 0 && (
        <div className="mt-4">
          <div className="pix mb-1 text-[11px] uppercase text-cyan">What your moves did</div>
          <ul className="grid gap-1 text-sm">
            {previews.map(({ id, p }) => (
              <li key={id} className="flex gap-2"><span className="text-accent" aria-hidden="true">›</span><span><b>{MOVES[id].name}:</b> {[...previewLines(p), MOVES[id].effect].join('. ')}.</span></li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-4">
        <div className="pix mb-1 text-[11px] uppercase text-cyan">What happened</div>
        <ul className="grid gap-1 text-sm">
          {[...next.log, ...happened].map((l, i) => (
            <li key={i} className="flex gap-2"><span className="text-accent" aria-hidden="true">›</span>{l}</li>
          ))}
        </ul>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button onClick={onClose} testId="continue" autoFocus>{next.over ? 'See the result ▸' : 'Next month ▸'}</Button>
        <span className="pix hidden text-[10px] uppercase text-line sm:inline">Enter to continue</span>
      </div>
    </Modal>
  );
}
