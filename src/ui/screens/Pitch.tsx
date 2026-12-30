import { useState } from 'react';
import { PARAMS, PERSONA_LABEL, issueRound, sheetsFor, type GameState, type TermSheet, type Turn } from '../../engine';
import { CapTable } from '../components/CapTable';
import { Button, Eyebrow, Frame } from '../components/ui';
import { pct, usd } from '../format';
import { SpriteIcon } from '../pixel/scenes';
import { ICONS } from '../pixel/sprites';

const TEMPLATE = {
  clean: { name: 'Clean', blurb: 'Fair price, standard terms. Investors get their money back first, or convert to shares. Never both.' },
  headline: { name: 'Big headline', blurb: 'The biggest number on the page. The catch: a 2x participating preference. At a modest exit, they take double their money and a share of the rest.' },
  small: { name: 'Small and fast', blurb: 'Half the money at a lower price, but no option pool shuffle. You keep more of the company.' },
} as const;

export function PitchScreen({ s, turn, onChoose }: { s: GameState; turn: Turn; onChoose: (i: number, ask?: number) => void }) {
  const round = turn.round;
  const [ask, setAsk] = useState<number | undefined>(undefined);
  const [haggled, setHaggled] = useState(false);
  const interested = round?.vcs.length ?? 0;
  if (round && interested > 0 && !haggled) {
    return <ValuationDuel s={s} turn={turn} onAsk={(a) => { setAsk(a); setHaggled(true); }} />;
  }
  return <Sheets s={s} turn={turn} ask={ask} onChoose={onChoose} />;
}

function ValuationDuel({ s, turn, onAsk }: { s: GameState; turn: Turn; onAsk: (ask: number | undefined) => void }) {
  const round = turn.round!;
  const arr = Math.max(1, round.arr);
  const market = round.basePre / arr;
  const maxMult = Math.min(60, Math.max(8, Math.ceil(market * 2.5)));
  const [mult, setMult] = useState(() => Math.round(market * 10) / 10);
  const value = Math.round(arr * mult);
  const vsMarket = mult / market;
  const read = vsMarket < 0.85 ? { t: 'Cheap. Every VC will say yes, and you give away more of the company than you need to.', c: 'text-warn' }
    : vsMarket <= 1.05 ? { t: 'Around what the market pays. Most interested VCs should say yes.', c: 'text-accent' }
    : vsMarket <= 1.25 ? { t: 'A stretch. Some VCs will walk. The ones who stay pay more.', c: 'text-warn' }
    : { t: 'Bold. Expect most or all VCs to walk.', c: 'text-fire' };
  return (
    <Frame hot="accent">
      <div className="flex items-start gap-4">
        <SpriteIcon sprite={ICONS.briefcase} scale={5} />
        <div>
          <Eyebrow>{round.stageName} round · month {s.month} · valuation duel</Eyebrow>
          <h1 className="display mt-1 text-3xl sm:text-4xl">{round.vcs.length} VC{round.vcs.length > 1 ? 's' : ''} want in. Name your price.</h1>
        </div>
      </div>
      <p className="mt-3 max-w-3xl text-sm text-dim">
        VCs price startups as a multiple of yearly revenue (ARR). Yours is <b className="num text-fg">{usd(arr)}</b>. Similar deals go for about <b className="num text-fg">{market.toFixed(1)}x</b>. Each VC has a top price you can't see. Ask above it and they walk. You get one shot.
      </p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {round.vcs.map((v) => (
          <li key={v.investor} className="frame p-2 text-sm">
            <div className="display">{v.investor}</div>
            {v.persona && <div className="pix text-[10px] uppercase text-cyan">{PERSONA_LABEL[v.persona].name}</div>}
            {v.persona && <div className="text-xs text-dim">{PERSONA_LABEL[v.persona].text}</div>}
            {(s.vcMemory[v.investor] ?? 0) !== 0 && <div className={`text-xs ${(s.vcMemory[v.investor] ?? 0) > 0 ? 'text-accent' : 'text-fire'}`}>{(s.vcMemory[v.investor] ?? 0) > 0 ? 'Remembers you fondly' : 'Remembers last time'}</div>}
          </li>
        ))}
      </ul>
      <div className="mt-6">
        <label htmlFor="ask" className="pix text-[11px] uppercase text-dim">Your ask: revenue multiple</label>
        <div className="mt-2 flex items-center gap-4">
          <input id="ask" type="range" min={1} max={maxMult} step={0.1} value={mult} onChange={(e) => setMult(Number(e.target.value))} className="duel-slider w-full" data-testid="ask-slider" />
          <span className="num w-20 text-right text-2xl">{mult.toFixed(1)}x</span>
        </div>
        <div className="num mt-3 text-3xl">{usd(value)} <span className="text-base text-dim">pre-money</span></div>
        <p className={`mt-2 text-sm ${read.c}`}>{read.t}</p>
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-4">
        <Button kind="ghost" onClick={() => onAsk(undefined)} testId="ask-skip">Take their price</Button>
        <Button onClick={() => onAsk(value)} testId="ask-send">Send my price ▸</Button>
      </div>
    </Frame>
  );
}

function Sheets({ s, turn, ask, onChoose }: { s: GameState; turn: Turn; ask?: number; onChoose: (i: number, ask?: number) => void }) {
  const sheets = turn.round && ask !== undefined ? sheetsFor(s, turn.round, ask) : turn.sheets ?? [];
  const walked = ask !== undefined && sheets.length === 0;
  const [selected, setSelected] = useState<number | null>(sheets.length ? 0 : null);
  const after = selected !== null ? capAfter(s, sheets[selected]) : null;
  return (
    <div className="grid gap-5">
      <Frame hot={sheets.length ? 'accent' : 'fire'}>
        <div className="flex items-start gap-4">
          <SpriteIcon sprite={ICONS.briefcase} scale={5} />
          <div>
            <Eyebrow>{turn.stageName} round · month {s.month}</Eyebrow>
            <h1 className="display mt-1 text-3xl sm:text-4xl">{sheets.length ? `${sheets.length} term sheet${sheets.length > 1 ? 's' : ''} on the table` : walked ? 'You asked too much. Every VC walked.' : 'Every investor passed'}</h1>
            {ask !== undefined && sheets.length > 0 && <p className="mt-1 text-sm text-accent">{sheets.length} of {turn.round!.vcs.length} said yes to {usd(ask)}.</p>}
          </div>
        </div>
        <ul className="mt-4 grid gap-1 text-sm">
          {(turn.vcFeedback ?? []).map((l, i) => (
            <li key={i} className="flex gap-2"><span className="text-accent" aria-hidden="true">›</span>{l}</li>
          ))}
        </ul>
        {sheets.length === 0 && (
          <div className="mt-5">
            <p className="text-sm text-dim">{walked ? `No money this time, and the team took it hard. You wait ${PARAMS.fundraise.cooldownMonths} months before you can pitch again.` : `A failed round makes the next one harder. Every investor now prices in a 10% signal penalty, and you wait ${PARAMS.fundraise.cooldownMonths} months before you can pitch again.`}</p>
            <Button onClick={() => onChoose(-1, ask)} className="mt-4" testId="sheet-continue">Back to the company</Button>
          </div>
        )}
      </Frame>

      {sheets.length > 0 && (
        <>
          <p className="max-w-3xl text-sm text-dim">
            <b className="text-fg">Signing adds a board seat.</b> The lead investor sets an MRR target for the next 6 months. Miss it twice and they can fire you.{' '}
            <b className="text-fg">How to read these:</b> raise is the cash you get. Pre-money is what they say the company is worth before their cash goes in. Watch your stake after: every sheet shrinks it, and the option pool top-up comes out of your share, not theirs.
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {sheets.map((sh, i) => (
              <button key={sh.template} onClick={() => setSelected(i)} aria-pressed={selected === i} data-testid={`sheet-${sh.template}`}
                className={`frame relative p-4 text-left ${selected === i ? 'frame-hot -translate-y-1' : 'hover:-translate-y-0.5'}`}>
                <div className="pix text-[10px] uppercase text-dim">{sh.investor}</div>
                <div className="display text-2xl">{TEMPLATE[sh.template].name}</div>
                <dl className="num mt-3 grid grid-cols-2 gap-y-1.5 text-sm">
                  <dt className="text-dim">Raise</dt><dd className="text-right text-accent">{usd(sh.raise)}</dd>
                  <dt className="text-dim">Pre-money</dt><dd className="text-right">{usd(sh.pre)}</dd>
                  <dt className="text-dim">Post-money</dt><dd className="text-right">{usd(sh.post)}</dd>
                  <dt className="text-dim">Your stake</dt><dd className="text-right">{pct(sh.founderBefore)} → <b>{pct(sh.founderAfter)}</b></dd>
                  <dt className="text-dim">Preference</dt><dd className={`text-right ${sh.participating ? 'text-fire' : ''}`}>{sh.prefMultiple}x {sh.participating ? 'particip.' : 'non-part.'}</dd>
                  <dt className="text-dim">Pool top-up</dt><dd className="text-right">{sh.poolTopUp ? `+${(sh.poolNewShares / 1000).toFixed(0)}k sh` : 'none'}</dd>
                </dl>
                <p className="mt-3 text-xs text-dim">{TEMPLATE[sh.template].blurb}</p>
                {sh.poolTopUp && <p className="mt-2 text-xs text-warn">Real price for your shares: {usd(effectivePre(s, sh))}, not {usd(sh.pre)}.</p>}
              </button>
            ))}
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <Frame title="Cap table now"><CapTable cap={s.captable} highlight="founders" /></Frame>
            <Frame title={selected !== null ? `After the ${TEMPLATE[sheets[selected].template].name.toLowerCase()} sheet` : 'After'}>
              {after ? <CapTable cap={after} highlight="founders" /> : <p className="text-sm text-dim">Pick a sheet to see it.</p>}
            </Frame>
          </div>
          <div className="flex flex-wrap justify-end gap-4">
            <Button kind="ghost" onClick={() => onChoose(-1, ask)} testId="sheet-walk">Walk away</Button>
            <Button onClick={() => selected !== null && onChoose(selected, ask)} disabled={selected === null} testId="sheet-sign">
              Sign {selected !== null ? TEMPLATE[sheets[selected].template].name.toLowerCase() : ''} ▸
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function capAfter(s: GameState, sh: TermSheet) {
  return issueRound(s.captable, sh.raise, sh.pre, sh.poolTopUp ? PARAMS.fundraise.poolTarget : null, { id: 'new', name: `${sh.investor} (new)` },
    { invested: sh.raise, multiple: sh.prefMultiple, participating: sh.participating, round: s.roundsRaised + 1 });
}

function effectivePre(s: GameState, sh: TermSheet) {
  const sPre = s.captable.reduce((t, h) => t + h.shares, 0);
  return (sPre * sh.raise) / sh.investorShares;
}
