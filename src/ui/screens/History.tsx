import { useMemo, useState } from 'react';
import { BADGES, CHALLENGES, LEVEL_BY_ID, MODES, MODE_IDS, type Mode } from '../../engine';
import { useThemeColors } from '../components/Charts';
import { Button, Eyebrow, Frame, Num } from '../components/ui';
import { usd } from '../format';
import { SpriteIcon } from '../pixel/scenes';
import { FLAME } from '../pixel/sprites';
import { OFFICE_SKINS, OUTFITS } from '../pixel/cosmetics';
import { HISTORY_DAYS, todayIso, updateProgress, useProgress, type HistoryEntry } from '../progress';

const dayOffset = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const OUT: Record<string, string> = { dead: 'Out of cash', acquired: 'Acquired', zombie: 'Zombie', survivor: 'Survived', fired: 'Fired', ipo: 'IPO' };

/** Your score for one run: payout if you lived, otherwise nothing. */
const score = (e: HistoryEntry) => (e.outcome === 'dead' ? 0 : e.payout);

export function HistoryScreen({ onPlay, onReplay }: { onPlay: () => void; onReplay?: (e: HistoryEntry) => void }) {
  const progress = useProgress();
  const [mode, setMode] = useState<Mode | 'all'>('all');
  const today = todayIso();
  const yesterday = dayOffset(today, -1);
  const runs = useMemo(() => progress.history.filter((e) => mode === 'all' || e.mode === mode), [progress.history, mode]);

  const bestOn = (date: string) => {
    const xs = runs.filter((e) => e.date === date);
    if (!xs.length) return null;
    return xs.reduce((a, b) => (score(b) > score(a) || (score(b) === score(a) && b.month > a.month) ? b : a));
  };
  const tBest = bestOn(today);
  const yBest = bestOn(yesterday);
  const days = Array.from({ length: HISTORY_DAYS }, (_, i) => dayOffset(today, i - HISTORY_DAYS + 1));
  const trend = days.map((d) => ({ date: d, best: bestOn(d) }));
  const maxBest = Math.max(1, ...trend.map((t) => (t.best ? score(t.best) : 0)));
  const weekly = progress.history.filter((e) => e.kind === 'weekly');
  const bestEver = runs.reduce<HistoryEntry | null>((a, b) => (!a || score(b) > score(a) ? b : a), null);
  const survived = runs.filter((e) => e.outcome !== 'dead').length;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Kept in this browser for {HISTORY_DAYS} days, and in your account if you sign in</Eyebrow>
          <h1 className="display text-4xl">Your history</h1>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Mode">
          {(['all', ...MODE_IDS] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={`pix px-2 py-1 text-[11px] uppercase ${mode === m ? 'bg-panel2 text-accent' : 'text-dim'}`}>
              {m === 'all' ? 'All' : MODES[m].name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        <Frame><div className="flex items-center gap-3"><SpriteIcon sprite={FLAME[0]} scale={4} /><Num label="Daily streak" value={`${progress.streak} day${progress.streak === 1 ? '' : 's'}`} big tip="Days in a row with a finished daily run." /></div></Frame>
        <Frame><Num label="Runs in 30 days" value={String(runs.length)} big /></Frame>
        <Frame><Num label="Survival rate" value={runs.length ? `${Math.round((survived / runs.length) * 100)}%` : '-'} big tip="Runs where you did not run out of cash." /></Frame>
        <Frame><Num label="Best payout" value={bestEver ? usd(score(bestEver)) : '-'} big className="text-accent" /></Frame>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Frame title="Yesterday vs today">
          <div className="grid grid-cols-2 gap-4">
            <DayCard label="Yesterday" e={yBest} />
            <DayCard label="Today" e={tBest} />
          </div>
          <p className="mt-3 text-sm text-dim">
            {tBest && yBest ? (score(tBest) >= score(yBest) ? `You beat yesterday by ${usd(score(tBest) - score(yBest))}.` : `Yesterday is still ahead by ${usd(score(yBest) - score(tBest))}.`) : tBest ? 'No run yesterday. Come back tomorrow to keep the streak going.' : 'No run today yet.'}
          </p>
          <p className="mt-1 text-sm text-dim">Tomorrow brings a new company at midnight UTC.</p>
        </Frame>
        <Frame title="Your best payout, day by day">
          <TrendBars trend={trend} max={maxBest} />
        </Frame>
      </div>

      <Frame title="Every run">
        {runs.length === 0 ? (
          <div>
            <p className="text-sm text-dim">Nothing yet. Finish a run and it shows up here.</p>
            <Button onClick={onPlay} className="mt-4">Play now</Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="history-table">
              <thead><tr className="pix text-left text-[10px] uppercase text-dim">
                <th className="py-1 pr-2 font-normal">Date</th><th className="pr-2 font-normal">Company</th><th className="pr-2 font-normal">Type</th><th className="pr-2 font-normal">Mode</th><th className="pr-2 font-normal">Result</th><th className="pr-2 text-right font-normal">Payout</th><th className="font-normal" />
              </tr></thead>
              <tbody>
                {runs.map((e) => (
                  <tr key={e.id} className="border-t-2 border-line/50">
                    <td className="num py-1.5 pr-2 text-dim">{e.date.slice(5)}</td>
                    <td className="pr-2">{e.company}</td>
                    <td className="pr-2 text-dim">{e.kind === 'campaign' && e.level && LEVEL_BY_ID[e.level] ? <>Level {LEVEL_BY_ID[e.level].n} <span className="text-warn">{'★'.repeat(e.stars ?? 0)}</span><span className="text-line">{'★'.repeat(3 - (e.stars ?? 0))}</span></> : e.kind}</td>
                    <td className="pr-2 text-dim">{MODES[e.mode].name}</td>
                    <td className={`pr-2 ${e.outcome === 'dead' || e.outcome === 'fired' ? 'text-danger' : 'text-accent'}`}>{OUT[e.outcome] ?? e.outcome}{e.outcome === 'dead' ? ` m${e.month}` : ''}</td>
                    <td className="num pr-2 text-right">{usd(score(e))}</td>
                    <td className="text-right">{onReplay && e.config && <button className="pix text-[10px] uppercase text-cyan hover:underline" onClick={() => onReplay(e)}>Replay</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Frame>

      <div className="grid gap-5 lg:grid-cols-2">
        <Frame title="Weekly crises · your bests">
          <ul className="grid gap-2 text-sm">
            {CHALLENGES.map((c) => {
              const mine = weekly.filter((w) => w.config?.challenge === c.id).sort((a, b) => score(b) - score(a))[0];
              return (
                <li key={c.id} className="flex justify-between gap-3 border-b-2 border-line/50 pb-1">
                  <span>{c.name}</span>
                  <span className="num text-dim">{mine ? (mine.outcome === 'dead' ? `died m${mine.month}` : usd(score(mine))) : 'not played'}</span>
                </li>
              );
            })}
          </ul>
        </Frame>
        <Looks />
      </div>
    </div>
  );
}

function DayCard({ label, e }: { label: string; e: HistoryEntry | null }) {
  return (
    <div className="bg-panel2 p-3">
      <div className="pix text-[10px] uppercase text-dim">{label}</div>
      {e ? (
        <>
          <div className="num text-2xl">{e.outcome === 'dead' ? `Died m${e.month}` : usd(e.payout)}</div>
          <div className="text-xs text-dim">{e.company} · {MODES[e.mode].name}</div>
        </>
      ) : <div className="text-sm text-dim">No run</div>}
    </div>
  );
}

function TrendBars({ trend, max }: { trend: Array<{ date: string; best: HistoryEntry | null }>; max: number }) {
  const c = useThemeColors();
  return (
    <div>
      <svg viewBox="0 0 300 100" className="h-32 w-full" role="img" aria-label="Best payout for each of the last 30 days">
        {trend.map((t, i) => {
          const v = t.best ? score(t.best) : 0;
          const h = t.best ? Math.max(3, (v / max) * 90) : 0;
          return (
            <g key={t.date}>
              <rect x={i * 10 + 1} y={98 - 90} width={8} height={90} fill={c.line} opacity={0.25} />
              {t.best && <rect x={i * 10 + 1} y={98 - h} width={8} height={h} fill={t.best.outcome === 'dead' ? c.fire : c.accent}><title>{`${t.date}: ${t.best.outcome === 'dead' ? 'died' : usd(v)}`}</title></rect>}
            </g>
          );
        })}
      </svg>
      <div className="flex justify-between text-[10px] text-dim"><span>30 days ago</span><span>Today</span></div>
    </div>
  );
}

function Looks() {
  const p = useProgress();
  const have = p.badges.length;
  return (
    <Frame title={`Your looks · ${have} of ${BADGES.length} badges`}>
      <p className="text-xs text-dim">Badges unlock office styles and founder outfits. They change how things look, never the numbers.</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div>
          <div className="pix text-[10px] uppercase text-dim">Office</div>
          <ul className="mt-1 grid gap-1 text-sm">
            {OFFICE_SKINS.map((s) => (
              <li key={s.id}>
                <button disabled={have < s.badges} onClick={() => updateProgress({ cosmetics: { ...p.cosmetics, office: s.id } })}
                  className={`flex w-full items-center gap-2 px-2 py-1 text-left ${p.cosmetics.office === s.id ? 'bg-panel2 text-accent' : have < s.badges ? 'opacity-50' : 'hover:bg-panel2'}`}>
                  <span className="inline-block h-3 w-3" style={{ background: s.wall, boxShadow: `inset 0 -1px 0 ${s.sign}` }} />
                  {s.name}{have < s.badges ? ` · ${s.badges} badges` : ''}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="pix text-[10px] uppercase text-dim">Founder outfit</div>
          <ul className="mt-1 grid gap-1 text-sm">
            {OUTFITS.map((o) => (
              <li key={o.id}>
                <button disabled={have < o.badges} onClick={() => updateProgress({ cosmetics: { ...p.cosmetics, outfit: o.id } })}
                  className={`w-full px-2 py-1 text-left ${p.cosmetics.outfit === o.id ? 'bg-panel2 text-accent' : have < o.badges ? 'opacity-50' : 'hover:bg-panel2'}`}>
                  {o.name}{have < o.badges ? ` · ${o.badges} badges` : ''}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Frame>
  );
}
