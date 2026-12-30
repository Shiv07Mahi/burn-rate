import { useState } from 'react';
import { PARAMS, issueRound, type GameState, type TermSheet, type Turn } from '../../engine';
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

export function PitchScreen({ s, turn, onChoose }: { s: GameState; turn: Turn; onChoose: (i: number) => void }) {
  const sheets = turn.sheets ?? [];
  const [selected, setSelected] = useState<number | null>(sheets.length ? 0 : null);
  const after = selected !== null ? capAfter(s, sheets[selected]) : null;
  return (
    <div className="grid gap-5">
      <Frame hot={sheets.length ? 'accent' : 'fire'}>
        <div className="flex items-start gap-4">
          <SpriteIcon sprite={ICONS.briefcase} scale={5} />
          <div>
            <Eyebrow>{turn.stageName} round · month {s.month}</Eyebrow>
            <h1 className="display mt-1 text-3xl sm:text-4xl">{sheets.length ? `${sheets.length} term sheet${sheets.length > 1 ? 's' : ''} on the table` : 'Every investor passed'}</h1>
          </div>
        </div>
        <ul className="mt-4 grid gap-1 text-sm">
          {(turn.vcFeedback ?? []).map((l, i) => (
            <li key={i} className="flex gap-2"><span className="text-accent" aria-hidden="true">›</span>{l}</li>
          ))}
        </ul>
        {sheets.length === 0 && (
          <div className="mt-5">
            <p className="text-sm text-dim">A failed round makes the next one harder. Every investor now prices in a 10% signal penalty, and you wait {PARAMS.fundraise.cooldownMonths} months before you can pitch again.</p>
            <Button onClick={() => onChoose(-1)} className="mt-4" testId="sheet-continue">Back to the company</Button>
          </div>
        )}
      </Frame>

      {sheets.length > 0 && (
        <>
          <p className="max-w-3xl text-sm text-dim">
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
            <Button kind="ghost" onClick={() => onChoose(-1)} testId="sheet-walk">Walk away</Button>
            <Button onClick={() => selected !== null && onChoose(selected)} disabled={selected === null} testId="sheet-sign">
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
