import { useState } from 'react';
import { PARAMS, issueRound, type GameState, type TermSheet, type Turn } from '../../engine';
import { CapTable } from '../components/CapTable';
import { Button, Panel } from '../components/Panel';
import { pct, usd } from '../format';

const TEMPLATE_NAME = { clean: 'Clean', headline: 'Big headline', small: 'Small and fast' } as const;

export function PitchScreen({ s, turn, onChoose }: { s: GameState; turn: Turn; onChoose: (i: number) => void }) {
  const sheets = turn.sheets ?? [];
  const [selected, setSelected] = useState<number | null>(sheets.length ? 0 : null);
  const after = selected !== null ? capAfter(s, sheets[selected]) : null;
  return (
    <div className="grid gap-4">
      <Panel title={`${turn.stageName} round · month ${s.month}`}>
        <h1 className="text-2xl font-semibold">{sheets.length ? `${sheets.length} term sheet${sheets.length > 1 ? 's' : ''} on the table` : 'No term sheets'}</h1>
        <ul className="mt-3 grid gap-1 text-sm">
          {(turn.vcFeedback ?? []).map((l, i) => (
            <li key={i} className="flex gap-2"><span className="text-accent" aria-hidden="true">›</span>{l}</li>
          ))}
        </ul>
        {sheets.length === 0 && (
          <div className="mt-4">
            <p className="text-sm text-dim">A failed round makes the next one harder: every investor prices in a 10% signal penalty, and you wait {PARAMS.fundraise.cooldownMonths} months before pitching again.</p>
            <Button onClick={() => onChoose(-1)} className="mt-3" testId="sheet-continue">Back to the company</Button>
          </div>
        )}
      </Panel>

      {sheets.length > 0 && (
        <div className="grid gap-3 md:grid-cols-3">
          {sheets.map((sh, i) => (
            <button key={sh.template} onClick={() => setSelected(i)} aria-pressed={selected === i} data-testid={`sheet-${sh.template}`}
              className={`rounded-lg border p-4 text-left ${selected === i ? 'border-accent bg-accent/10' : 'border-line bg-panel hover:border-dim'}`}>
              <div className="text-xs uppercase tracking-wider text-dim">{TEMPLATE_NAME[sh.template]} · {sh.investor}</div>
              <dl className="num mt-2 grid grid-cols-2 gap-y-1 text-sm">
                <dt className="text-dim">Raise</dt><dd className="text-right">{usd(sh.raise)}</dd>
                <dt className="text-dim">Pre-money</dt><dd className="text-right">{usd(sh.pre)}</dd>
                <dt className="text-dim">Post-money</dt><dd className="text-right">{usd(sh.post)}</dd>
                <dt className="text-dim">Your stake</dt><dd className="text-right">{pct(sh.founderBefore)} → <span className="text-fg">{pct(sh.founderAfter)}</span></dd>
                <dt className="text-dim">Preference</dt><dd className="text-right">{sh.prefMultiple}x {sh.participating ? 'participating' : 'non-part.'}</dd>
                <dt className="text-dim">Pool top-up</dt><dd className="text-right">{sh.poolTopUp ? `+${sh.poolNewShares.toLocaleString('en-US')} sh` : 'none'}</dd>
              </dl>
              {sh.poolTopUp && (
                <p className="mt-2 text-xs text-dim">The pool is created before they invest, so you pay for it. Effective pre-money: {usd(effectivePre(s, sh))}.</p>
              )}
            </button>
          ))}
        </div>
      )}

      {sheets.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <Panel title="Cap table now"><CapTable cap={s.captable} highlight="founders" /></Panel>
          <Panel title={selected !== null ? `After ${TEMPLATE_NAME[sheets[selected].template].toLowerCase()} sheet` : 'After'}>
            {after ? <CapTable cap={after} highlight="founders" /> : <p className="text-sm text-dim">Pick a sheet to see it.</p>}
          </Panel>
        </div>
      )}

      {sheets.length > 0 && (
        <div className="flex flex-wrap justify-end gap-3">
          <Button kind="ghost" onClick={() => onChoose(-1)} testId="sheet-walk">Walk away</Button>
          <Button onClick={() => selected !== null && onChoose(selected)} disabled={selected === null} testId="sheet-sign">
            Sign {selected !== null ? `${TEMPLATE_NAME[sheets[selected].template].toLowerCase()} sheet` : ''}
          </Button>
        </div>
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
