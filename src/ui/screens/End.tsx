import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BADGES, DEFAULT_CONFIG, LEVELS, LEVEL_BY_ID, MODES, SECTORS, TRAITS, gameMonths, levelStars, type LevelDef, beginTurn, costliestDecision, earnedBadges, expertGame, finalize, mrrOf, newGame, ownership,
  playGame, resolve, rivalName, shareText, type CostliestDecision, type GameState, type MonthRecord, type PlayedGame, type Result,
} from '../../engine';
import { CashChart, OwnershipChart } from '../components/Charts';
import { Button, Eyebrow, Frame, Num, useTween } from '../components/ui';
import { WaterfallBar } from '../components/WaterfallBar';
import { usd } from '../format';
import { SpriteIcon } from '../pixel/scenes';
import { HANDSHAKE, TOMBSTONE, TROPHY, ZOMBIE, COIN, type Sprite } from '../pixel/sprites';
import { HARD_UNLOCK_PAYOUT, modeLocked, recordFinish, todayIso, useAccount, useProgress, type HistoryEntry, type Progress } from '../progress';
import { Stars } from './Campaign';
import { markDailyDone, type SavedRun } from '../storage';

const OUTCOME: Record<string, { title: string; tone: string; sprite: Sprite; line: string }> = {
  dead: { title: 'Out of cash', tone: 'text-danger', sprite: TOMBSTONE, line: 'The fuse burned out.' },
  acquired: { title: 'Acquired', tone: 'text-accent', sprite: HANDSHAKE, line: 'You sold the company.' },
  zombie: { title: 'Zombie', tone: 'text-warn', sprite: ZOMBIE, line: 'Alive, but barely grew.' },
  survivor: { title: 'You made it', tone: 'text-accent', sprite: TROPHY, line: 'Still standing at the end.' },
  fired: { title: 'Fired', tone: 'text-danger', sprite: TOMBSTONE, line: 'Your board fired you as CEO.' },
  ipo: { title: 'IPO', tone: 'text-accent', sprite: COIN, line: 'You rang the bell. The company went public.' },
};

/** The best earlier run to race against: same company and mode if you have one, else your best in this mode. */
function ghostRun(history: HistoryEntry[], run: SavedRun, mode: string, excludeId?: string): { entry: HistoryEntry; history: MonthRecord[] } | null {
  const pool = history.filter((h) => h.id !== excludeId && h.decisions && h.decisions.length > 0 && h.mode === mode);
  const same = pool.filter((h) => h.seed === run.seed);
  const pick = (same.length ? same : pool).sort((a, b) => b.payout - a.payout || b.month - a.month)[0];
  if (!pick) return null;
  try {
    return { entry: pick, history: playGame(pick.seed, pick.decisions!, pick.config ?? DEFAULT_CONFIG).final.history };
  } catch {
    return null;
  }
}

export function EndScreen({ run, played, onHistory, onPractice, onHome, onExpert, onLevel, onCampaign }: {
  run: SavedRun; played: PlayedGame; onHistory: () => void; onPractice: () => void; onHome: () => void; onExpert: () => void;
  onLevel?: (id: string) => void; onCampaign?: () => void;
}) {
  const s = played.final;
  const r = useMemo(() => finalize(s), [s]);
  const badges = useMemo(() => earnedBadges(s, r), [s, r]);
  const mode = s.config.mode;
  const level = s.config.level ? LEVEL_BY_ID[s.config.level] : undefined;
  const stars = level ? levelStars(level, s, r) : 0;
  const total = gameMonths(s.config);
  const account = useAccount();
  const progress = useProgress();
  // What this run opened, judged against progress from before it was recorded.
  const [before] = useState<Progress>(progress);
  const [unlocked, setUnlocked] = useState(false);
  const [entryId, setEntryId] = useState<string | undefined>(undefined);
  const [costly, setCostly] = useState<CostliestDecision | null | 'loading'>('loading');
  const [par, setPar] = useState<number | null>(null);
  const [copied, setCopied] = useState<'text' | 'link' | null>(null);
  const payoutShown = useTween(r.founderPayout, 1600, 0);

  // Count each finished game once, even if this screen renders again.
  useEffect(() => {
    const key = `burnrate:recorded:${run.seed}:${mode}:${run.decisions.length}:${run.mode}`;
    let seen = false;
    try {
      seen = !!localStorage.getItem(key);
      if (!seen) localStorage.setItem(key, '1');
    } catch {
      /* ignore */
    }
    if (run.mode === 'daily') markDailyDone(todayIso(), mode);
    if (seen) return;
    setUnlocked(recordFinish({
      date: todayIso(), kind: run.mode, mode, seed: run.seed, company: s.company.name, outcome: r.outcome,
      payout: Math.round(r.founderPayout), month: r.deathMonth ?? r.monthsSurvived, peakMrr: Math.round(r.peakMrr),
      decisions: run.decisions, config: s.config, ...(level ? { level: level.id, stars } : {}),
    }, badges.map((b) => b.id)));
    const latest = progressId();
    setEntryId(latest);
  }, [run.seed, run.decisions, run.mode, mode, r, badges, s.company.name, s.config, level, stars]);

  useEffect(() => {
    const a = window.setTimeout(() => setCostly(costliestDecision(played, run.decisions)), 40);
    const b = window.setTimeout(() => {
      const x = expertGame(newGame(run.seed, s.config), beginTurn, resolve);
      setPar(finalize(x.final).founderPayout);
    }, 80);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [played, run.decisions, run.seed, s.config]);

  const ghost = useMemo(() => ghostRun(progress.history, run, mode, entryId), [progress.history, run, mode, entryId]);
  const own = useMemo(() => played.states.slice(1).map((st, i) => ({ month: i + 1, you: ownership(st.captable, 'founders') })), [played]);
  const share = shareText(s, r, { url: window.location.origin, par: par ?? undefined, stars: level ? stars : undefined });
  const o = OUTCOME[r.outcome];
  const link = challengeLink(run, s, r, account?.username);
  const beatTarget = run.target ? r.founderPayout > run.target.payout : null;
  const lessons = whatHappened(s, r, played);

  const copy = async (what: 'text' | 'link') => {
    try {
      await navigator.clipboard.writeText(what === 'text' ? share : link);
      setCopied(what);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div className="grid gap-5" data-testid="end-screen">
      {level && <LevelResult level={level} s={s} r={r} stars={stars} before={before} onLevel={onLevel} onCampaign={onCampaign} />}
      <Frame hot={r.outcome === 'dead' || r.outcome === 'fired' ? 'fire' : 'accent'} className="memo">
        <div className="pix flex flex-wrap justify-between gap-2 border-b-2 border-line pb-2 text-[10px] uppercase text-dim">
          <span>Investor memo · confidential</span>
          <span>{s.company.name} · {MODES[mode].name} · {SECTORS[s.config.sector ?? 'saas'].name} · {TRAITS[s.trait].name}</span>
        </div>
        <div className="mt-4 grid items-center gap-6 md:grid-cols-[auto_1fr_auto]">
          <div className="reveal justify-self-center bg-panel2 p-4"><SpriteIcon sprite={o.sprite} scale={8} label={o.title} /></div>
          <div>
            <Eyebrow>{level ? `Level ${level.n} · ${level.name}` : run.mode === 'daily' ? 'Daily run' : run.mode === 'weekly' ? 'Weekly crisis' : run.mode === 'challenge' ? 'Challenge' : 'Practice'} · ended month {Math.min(total, r.deathMonth ?? r.monthsSurvived + (r.outcome === 'survivor' || r.outcome === 'zombie' || r.outcome === 'ipo' ? 0 : 1))} of {total}</Eyebrow>
            <h1 className={`display mt-1 text-5xl sm:text-6xl ${o.tone}`} data-testid="outcome">{o.title}</h1>
            <p className="mt-2 text-dim">
              {o.line}{' '}
              {r.outcome === 'dead' && `You ran out of cash in month ${r.deathMonth}. Peak MRR was ${usd(r.peakMrr)}.`}
              {r.outcome === 'acquired' && `The deal closed at ${usd(r.exitValue)}.`}
              {r.outcome === 'fired' && `You missed two board targets. The company was sold at 3x ARR, ${usd(r.exitValue)}, and you keep your shares.`}
              {r.outcome === 'zombie' && 'ARR grew less than 2x, so the company is valued at 3x ARR.'}
              {r.outcome === 'survivor' && 'Valued as if you raised a Series A on your last 3 months.'}
              {r.outcome === 'ipo' && `ARR passed ${usd(3_000_000)}, so public markets valued you 50% above a Series A: ${usd(r.exitValue)}.`}
            </p>
            {run.target && (
              <p className={`display mt-3 text-xl ${beatTarget ? 'text-accent' : 'text-fire'}`}>
                {beatTarget ? `You beat ${run.target.name}'s ${usd(run.target.payout)}.` : `${run.target.name}'s ${usd(run.target.payout)} still stands.`}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-5 md:grid-cols-1">
            <Num label="Your payout" value={usd(payoutShown)} big className={r.founderPayout > 0 ? 'text-accent' : 'text-danger'} tip="What you personally walk away with after debt and every investor's preference." />
            <Num label="Expert par" value={par === null ? '…' : usd(par)} tip="What the expert bot, which looks 6 months ahead before every move, took home on this exact company with the same luck." />
          </div>
        </div>
        {par !== null && (
          <p className="mt-4 border-t-2 border-line pt-3 text-sm" data-testid="par-line">
            {r.founderPayout > par ? <span className="text-accent">You beat the expert by {usd(r.founderPayout - par)}.</span> : r.founderPayout === par ? 'You matched the expert exactly.' : <span className="text-dim">The expert made {usd(par - r.founderPayout)} more. <button className="text-cyan underline" onClick={onExpert}>Watch how it played today's company</button>.</span>}
          </p>
        )}
      </Frame>

      {unlocked && (
        <Frame hot="accent">
          <p className="display text-2xl text-accent">Hard mode unlocked</p>
          <p className="mt-1 text-sm text-dim">You took home {usd(r.founderPayout)} on Medium, past the {usd(HARD_UNLOCK_PAYOUT)} bar. Funding winter is open.</p>
        </Frame>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Frame title={ghost ? `Cash and MRR · dashed line: your best ${ghost.entry.seed === run.seed ? 'run on this company' : `${MODES[mode].name} run`} (${usd(ghost.entry.payout)})` : 'Cash and MRR, month by month'}>
          <CashChart history={s.history} height={240} ghost={ghost?.history} ghostLabel="Your best" />
        </Frame>
        <Frame title="Your stake over time">
          <OwnershipChart points={own} />
          <p className="mt-2 text-xs text-dim">Every round and warrant shrinks your slice. The option pool top-up comes out of yours, not the investors'.</p>
        </Frame>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Frame title="The autopsy · what decided it" hot={costly && costly !== 'loading' ? 'fire' : undefined}>
          {costly === 'loading' && <p className="text-sm text-dim">Replaying your game with every other pair of moves you were offered…</p>}
          {costly === null && <p>No single different pair of moves would have done better. Clean game.</p>}
          {costly && costly !== 'loading' && (
            <div data-testid="costliest">
              <p className="display text-xl leading-snug">{costly.text}</p>
              {r.outcome === 'dead' && costly.lastSavableMonth && (
                <p className="mt-3 text-sm text-dim">The last month one different decision could still have saved the company was month {costly.lastSavableMonth}. After that it was already dead, even though the cash lasted until month {r.deathMonth}.</p>
              )}
            </div>
          )}
          {lessons.length > 0 && (
            <ul className="mt-4 grid gap-1 border-t-2 border-line pt-3 text-sm">
              {lessons.map((l) => <li key={l} className="flex gap-2"><span className="text-fire" aria-hidden="true">›</span>{l}</li>)}
            </ul>
          )}
        </Frame>
        <Frame title="Exit waterfall · who gets paid first">
          {r.exitValue > 0 ? <WaterfallBar w={r.waterfall} /> : <p className="text-sm text-dim">No exit, so nobody gets anything.</p>}
        </Frame>
      </div>

      {s.rival && <RivalResult played={played} />}

      <Frame title={`Badges · ${badges.length} of ${BADGES.length}`}>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {BADGES.map((b) => {
            const got = badges.some((x) => x.id === b.id);
            return (
              <li key={b.id} className={`p-2 ${got ? 'bg-panel2' : 'opacity-40'}`}>
                <div className={`pix text-[11px] uppercase ${got ? 'text-accent' : 'text-dim'}`}>{got ? '★ ' : '☆ '}{b.name}</div>
                <div className="text-xs text-dim">{b.text}</div>
              </li>
            );
          })}
        </ul>
      </Frame>

      <div className="grid gap-5 lg:grid-cols-2">
        <Frame title="Share it">
          <ResultCard s={s} r={r} par={par} />
          <div className="mt-4 flex flex-wrap gap-3">
            <Button kind="ghost" onClick={() => void copy('link')} testId="copy-challenge">{copied === 'link' ? 'Link copied' : 'Copy challenge link'}</Button>
            <Button kind="ghost" onClick={() => void copy('text')}>{copied === 'text' ? 'Copied' : 'Copy text result'}</Button>
          </div>
          <p className="mt-2 text-xs text-dim">The challenge link opens this exact company, with the same luck, and your score to beat.</p>
          <pre className="num mt-3 whitespace-pre-wrap bg-ink p-3 text-xs" data-testid="share-text">{share}</pre>
        </Frame>
        <Frame title="What next">
          <p className="text-sm text-dim">This run is saved in your history for 30 days{account ? ' and synced to your account' : ' in this browser'}.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={onPractice}>{level ? 'Try this level again ▸' : 'Play again ▸'}</Button>
            {level && onCampaign && <Button kind="ghost" onClick={onCampaign}>Campaign map</Button>}
            <Button kind="ghost" onClick={onHistory}>Your history</Button>
            <Button kind="ghost" onClick={onExpert}>Watch the expert</Button>
            <Button kind="ghost" onClick={onHome}>Home</Button>
          </div>
        </Frame>
      </div>
    </div>
  );
}

/** The campaign result: stars, the goal checklist, and the way on. */
function LevelResult({ level, s, r, stars, before, onLevel, onCampaign }: {
  level: LevelDef; s: GameState; r: Result; stars: number; before: Progress; onLevel?: (id: string) => void; onCampaign?: () => void;
}) {
  const next = LEVELS[level.n];
  const best = before.levels?.[level.id] ?? 0;
  const firstClear = stars >= 1 && best === 0;
  const opened = firstClear && next ? next : undefined;
  const after: Progress = { ...before, levels: { ...(before.levels ?? {}), [level.id]: Math.max(best, stars) } };
  const unlockedMode = (['hard', 'brutal'] as const).find((m) => modeLocked(m, before) && !modeLocked(m, after));
  const rules = [level.goal, ...level.stars];
  return (
    <Frame hot={stars ? 'accent' : 'fire'} className="level-result">
      <div className="grid items-center gap-6 md:grid-cols-[auto_1fr_auto]">
        <div className="text-center">
          <div className="pix text-[10px] uppercase text-dim">Level {level.n}</div>
          <div className="star-pop mt-1" data-testid="level-stars"><Stars n={stars} size="text-5xl sm:text-6xl" /></div>
        </div>
        <div>
          <h1 className={`display text-4xl sm:text-5xl ${stars ? 'text-accent' : 'text-fire'}`} data-testid="level-outcome">
            {stars === 3 ? 'Perfect run' : stars ? 'Level cleared' : 'Goal missed'}
          </h1>
          <ul className="mt-3 grid gap-1 text-sm">
            {rules.map((g, i) => {
              const met = i === 0 ? stars >= 1 : g.met(s, r) && stars >= 1;
              return (
                <li key={g.text} className="flex items-center gap-2">
                  <span className={met ? 'text-accent' : 'text-danger'} aria-hidden="true">{met ? '✓' : '✗'}</span>
                  <span className={met ? '' : 'text-dim'}><span className="pix mr-2 text-[10px] uppercase text-dim">{i === 0 ? 'Goal' : `Star ${i + 1}`}</span>{g.text}</span>
                </li>
              );
            })}
          </ul>
          {best > stars && <p className="mt-2 text-xs text-dim">Your best on this level is still {best} star{best > 1 ? 's' : ''}.</p>}
          {opened && <p className="pix mt-3 text-[11px] uppercase text-warn">Level {opened.n} unlocked: {opened.name}</p>}
          {unlockedMode && <p className="pix mt-1 text-[11px] uppercase text-warn">{MODES[unlockedMode].name} difficulty unlocked for daily runs</p>}
        </div>
        <div className="flex flex-wrap gap-3 md:flex-col">
          {stars >= 1 && next && onLevel && <Button kind="fire" onClick={() => onLevel(next.id)} testId="next-level">Level {next.n}: {next.name} ▸</Button>}
          {onLevel && <Button kind={stars ? 'ghost' : 'fire'} onClick={() => onLevel(level.id)} testId="retry-level">{stars ? 'Go for more stars' : 'Try again'}</Button>}
          {onCampaign && <Button kind="ghost" onClick={onCampaign} testId="campaign-map">Campaign map</Button>}
        </div>
      </div>
    </Frame>
  );
}

function progressId(): string | undefined {
  try {
    const raw = localStorage.getItem('burnrate:progress');
    const p = raw ? (JSON.parse(raw) as { history?: Array<{ id: string }> }) : null;
    return p?.history?.[0]?.id;
  } catch {
    return undefined;
  }
}

function challengeLink(run: SavedRun, s: GameState, r: Result, name?: string): string {
  const q = new URLSearchParams({ s: run.seed, k: btoa(JSON.stringify({ ...s.config, rival: s.config.rival })), p: String(Math.round(r.founderPayout)), n: name ?? 'A friend', o: r.outcome });
  return `${window.location.origin}/#/c?${q.toString()}`;
}

/** Plain-English notes on what shaped the run, from the record of the game. */
function whatHappened(s: GameState, r: Result, played: PlayedGame): string[] {
  const out: string[] = [];
  let worst: { month: number; drop: number } | null = null;
  for (const h of s.history) {
    const drop = h.cashStart - h.cashEnd - h.raised;
    if (!worst || drop > worst.drop) worst = { month: h.month, drop };
  }
  if (worst && worst.drop > 0) out.push(`Your worst month was month ${worst.month}: ${usd(worst.drop)} went out the door.`);
  if (s.flags.cofounderLeft) out.push(`Your co-founder walked out in month ${s.flags.cofounderLeft} after too long without pay.`);
  if (s.stagnationStrikes > 0) out.push(`The company stalled ${s.stagnationStrikes} time${s.stagnationStrikes > 1 ? 's' : ''}: MRR grew under 15% in 6 months, and people left.`);
  if (s.board && s.board.strikes > 0 && r.outcome !== 'fired') out.push(`You missed ${s.board.strikes} board target${s.board.strikes > 1 ? 's' : ''}.`);
  if (s.pivoted) out.push(`You pivoted in month ${s.flags.pivot}.`);
  const peakQ = Math.max(...s.history.map((h) => h.quality));
  if (s.history.length > 6 && s.quality < peakQ - 15) out.push(`Product quality fell from ${Math.round(peakQ)} to ${Math.round(s.quality)}, so churn rose.`);
  const raised = played.final.stagesRaised.length;
  if (raised === 0 && r.outcome !== 'dead') out.push('You never raised, so you kept the whole company, but grew slower.');
  return out.slice(0, 5);
}

/** A 1200 x 630 picture of your result, for LinkedIn or Instagram. */
function ResultCard({ s, r, par }: { s: GameState; r: Result; par: number | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState('');
  useEffect(() => {
    let live = true;
    const draw = async () => {
      try {
        // fonts.ready only waits for fonts the page already uses, and a theme may not
        // use the pixel fonts, so ask for each font the card draws with.
        await Promise.all(['700 44px "Pixelify Sans"', '20px Silkscreen', '700 64px "JetBrains Mono"'].map((f) => document.fonts?.load(f)));
        await document.fonts?.ready;
      } catch {
        /* draw with fallback fonts */
      }
      const c = ref.current;
      if (!c || !live) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const W = 1200;
      const H = 630;
      ctx.fillStyle = '#0b0d1a';
      ctx.fillRect(0, 0, W, H);
      // Stars and a skyline
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = i % 7 === 0 ? '#ffd23f' : '#3a3f6b';
        ctx.fillRect((i * 137) % W, (i * 53) % 300, 3, 3);
      }
      for (let x = 0; x < W; x += 40) {
        const h = 60 + ((x * 7919) % 140);
        ctx.fillStyle = '#12152b';
        ctx.fillRect(x, H - h, 36, h);
        for (let y = H - h + 10; y < H - 10; y += 16) {
          if (((x + y) / 8) % 3 < 1) {
            ctx.fillStyle = '#ffd23f33';
            ctx.fillRect(x + 8, y, 6, 6);
          }
        }
      }
      ctx.fillStyle = '#0b0d1acc';
      ctx.fillRect(0, 0, W, H);
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#eeeaff';
      ctx.font = '700 44px "Pixelify Sans", monospace';
      ctx.fillText('BURN', 60, 50);
      ctx.fillStyle = '#ff7a29';
      ctx.fillText('RATE', 60 + ctx.measureText('BURN').width, 50);
      ctx.fillStyle = '#9aa0c8';
      ctx.font = '20px Silkscreen, monospace';
      ctx.fillText(`${s.company.name.toUpperCase()} · ${MODES[s.config.mode].name.toUpperCase()} · ${SECTORS[s.config.sector ?? 'saas'].name.toUpperCase()}`, 60, 112);
      const o = OUTCOME[r.outcome];
      ctx.fillStyle = r.outcome === 'dead' || r.outcome === 'fired' ? '#ff4d5e' : r.outcome === 'zombie' ? '#ffd23f' : '#5cf28a';
      ctx.font = '700 96px "Pixelify Sans", monospace';
      ctx.fillText(o.title.toUpperCase(), 60, 160);
      ctx.fillStyle = '#eeeaff';
      ctx.font = '700 64px "JetBrains Mono", monospace';
      ctx.fillText(r.outcome === 'dead' ? `MONTH ${r.deathMonth}` : usd(r.founderPayout), 60, 280);
      ctx.fillStyle = '#9aa0c8';
      ctx.font = '22px Silkscreen, monospace';
      ctx.fillText(r.outcome === 'dead' ? 'RAN OUT OF CASH' : 'FOUNDER PAYOUT', 60, 352);
      if (par !== null) ctx.fillText(`EXPERT BOT: ${usd(par)}`, 60, 390);
      // 36-month grid
      const cell = 34;
      const gx = 700;
      const gy = 170;
      const months = gameMonths(s.config);
      for (let i = 0; i < months; i++) {
        const h = s.history[i];
        const col = i % 12;
        const row = Math.floor(i / 12);
        let fill = '#1a1e3a';
        if (h) fill = h.runway >= 12 ? '#5cf28a' : h.runway >= 6 ? '#ffd23f' : '#ff4d5e';
        if (r.outcome === 'dead' && i === s.history.length - 1) fill = '#000000';
        ctx.fillStyle = fill;
        ctx.fillRect(gx + col * (cell + 4) - 240, gy + row * (cell + 4) + 260, cell, cell);
      }
      ctx.fillStyle = '#9aa0c8';
      ctx.font = '18px Silkscreen, monospace';
      ctx.fillText(`${months} MONTHS OF RUNWAY`, 460, 400);
      const lvl = s.config.level ? LEVEL_BY_ID[s.config.level] : undefined;
      if (lvl) {
        const got = levelStars(lvl, s, r);
        ctx.fillStyle = '#ffd23f';
        ctx.font = '700 40px "Pixelify Sans", monospace';
        ctx.fillText(`LEVEL ${lvl.n} ${'★'.repeat(got)}${'☆'.repeat(3 - got)}`, 700, 50);
      }
      ctx.fillStyle = '#7df9ff';
      // Shrink the footer until the address fits, so long preview hosts are not cut off.
      const footer = `CAN YOU BEAT IT? ${window.location.host.toUpperCase()}`;
      let size = 24;
      ctx.font = `${size}px Silkscreen, monospace`;
      while (size > 12 && ctx.measureText(footer).width > W - 120) {
        size -= 1;
        ctx.font = `${size}px Silkscreen, monospace`;
      }
      ctx.fillText(footer, 60, 560);
      setUrl(c.toDataURL('image/png'));
    };
    void draw();
    return () => {
      live = false;
    };
  }, [s, r, par]);

  const shareImage = async () => {
    const c = ref.current;
    if (!c) return;
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
    if (!blob) return;
    const file = new File([blob], 'burn-rate-result.png', { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: 'Burn Rate', text: 'Can you beat my run?' });
        return;
      } catch {
        /* fall back to download */
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'burn-rate-result.png';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div>
      <canvas ref={ref} width={1200} height={630} className="hidden" aria-hidden="true" />
      {url ? <img src={url} alt={`Result card: ${OUTCOME[r.outcome].title}, ${usd(r.founderPayout)}`} className="w-full border-2 border-line" /> : <div className="aspect-[1200/630] w-full bg-panel2" />}
      <Button onClick={() => void shareImage()} className="mt-3" testId="share-card">Download or share the card</Button>
    </div>
  );
}

function RivalResult({ played }: { played: PlayedGame }) {
  const s = played.final;
  const r = s.rival!;
  const name = rivalName(s.seed);
  const yours = finalize(s);
  const theirs = finalize(r);
  const won = yours.founderPayout > theirs.founderPayout || (yours.outcome !== 'dead' && theirs.outcome === 'dead');
  return (
    <Frame title={`You vs ${name}`} hot={won ? 'accent' : 'fire'}>
      <p className={`display text-2xl ${won ? 'text-accent' : 'text-fire'}`}>{won ? `You beat ${name}.` : `${name} beat you.`}</p>
      <table className="num mt-3 w-full text-sm">
        <thead><tr className="text-dim"><th className="text-left font-normal" /><th className="text-right font-normal">You</th><th className="text-right font-normal">{name}</th></tr></thead>
        <tbody>
          <tr><td className="text-dim">Outcome</td><td className="text-right">{OUTCOME[yours.outcome].title}</td><td className="text-right">{OUTCOME[theirs.outcome].title}</td></tr>
          <tr><td className="text-dim">Final MRR</td><td className="text-right">{usd(mrrOf(s))}</td><td className="text-right">{usd(mrrOf(r))}</td></tr>
          <tr><td className="text-dim">Quality</td><td className="text-right">{Math.round(s.quality)}</td><td className="text-right">{Math.round(r.quality)}</td></tr>
          <tr><td className="text-dim">Founder payout</td><td className="text-right">{usd(yours.founderPayout)}</td><td className="text-right">{usd(theirs.founderPayout)}</td></tr>
        </tbody>
      </table>
    </Frame>
  );
}
