import { useEffect, useMemo, useState } from 'react';
import { MODES, MODE_IDS, MOVES, beginTurn, dailyConfig, dailySeed, expertGame, finalize, mrrOf, newGame, project, resolve, type Mode } from '../../engine';
import { CashChart } from '../components/Charts';
import { Button, Eyebrow, Frame, Fuse, Num } from '../components/ui';
import { usd } from '../format';
import { OfficeScene } from '../pixel/scenes';
import { todayUtc } from '../storage';

/** Watch the expert bot play today's company, month by month. */
export function ExpertScreen({ onPlay }: { onPlay: () => void }) {
  const today = todayUtc();
  const [mode, setMode] = useState<Mode>('medium');
  const game = useMemo(() => {
    const start = newGame(dailySeed(today), dailyConfig(mode, today));
    const g = expertGame(start, beginTurn, resolve);
    const turns = g.states.slice(0, -1).map((st) => beginTurn(st));
    return { ...g, turns, result: finalize(g.final) };
  }, [today, mode]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const n = game.decisions.length;

  useEffect(() => {
    setI(0);
    setPlaying(true);
  }, [mode]);

  useEffect(() => {
    if (!playing) return;
    if (i >= n) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setI((x) => Math.min(n, x + 1)), 900);
    return () => window.clearTimeout(id);
  }, [playing, i, n]);

  const s = game.states[i];
  const before = game.states[Math.max(0, i - 1)];
  const d = i > 0 ? game.decisions[i - 1] : null;
  const turn = i > 0 ? game.turns[i - 1] : null;
  const p = project(s);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Today's company · the expert bot looks 6 months ahead before every move</Eyebrow>
          <h1 className="display text-4xl">Watch the expert</h1>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Mode">
          {MODE_IDS.map((m) => (
            <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={`pix px-2 py-1 text-[11px] uppercase ${mode === m ? 'bg-panel2 text-accent' : 'text-dim'}`}>{MODES[m].name}</button>
          ))}
        </div>
      </div>

      <Frame>
        <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr_1.4fr] lg:items-end">
          <div>
            <div className="display text-2xl">{s.company.name}</div>
            <div className="num text-sm text-dim">Month {Math.min(36, s.month)} of 36</div>
          </div>
          <Fuse runway={p.runway} tip="Months of cash left at this burn." />
          <div className="grid grid-cols-3 gap-4">
            <Num label="Cash" value={usd(s.cash)} />
            <Num label="MRR" value={usd(mrrOf(s))} />
            <Num label="Final payout" value={i >= n ? usd(game.result.founderPayout) : '?'} className="text-accent" />
          </div>
        </div>
      </Frame>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_1fr]">
        <Frame className="p-0"><OfficeScene s={s} netBurn={p.netBurn} mrr={mrrOf(s)} runway={p.runway} /></Frame>
        <Frame title={d ? `Month ${before.month}: what the expert did` : 'Press play'}>
          {d && turn ? (
            <div className="grid gap-2 text-sm">
              <div><span className="text-dim">Offered:</span> {turn.offers.map((m) => MOVES[m].name).join(', ')}</div>
              <div><span className="text-dim">Played:</span> <b className="text-accent">{d.moves.length ? d.moves.map((m) => MOVES[m].name).join(' + ') : 'nothing'}</b></div>
              {turn.event && <div><span className="text-dim">Event:</span> {turn.event.title}{d.event ? `, chose ${d.event}` : ''}</div>}
              {turn.exitOffer && <div><span className="text-dim">Exit offer:</span> {usd(turn.exitOffer.value)}, {d.exit ? 'sold' : 'declined'}</div>}
              <ul className="mt-2 grid gap-1 border-t-2 border-line pt-2 text-xs text-dim">
                {s.log.slice(0, 6).map((l, k) => <li key={k}>› {l}</li>)}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-dim">The expert is about to play {n} months on today's {MODES[mode].name} company. Watch which moves it picks and when it raises.</p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button kind="ghost" onClick={() => { setPlaying(false); setI((x) => Math.max(0, x - 1)); }}>◂</Button>
            <Button onClick={() => (i >= n ? (setI(0), setPlaying(true)) : setPlaying(!playing))} testId="expert-play">{i >= n ? 'Replay' : playing ? 'Pause' : 'Play'}</Button>
            <Button kind="ghost" onClick={() => { setPlaying(false); setI((x) => Math.min(n, x + 1)); }}>▸</Button>
            <Button kind="ghost" onClick={() => { setPlaying(false); setI(n); }}>Skip to end</Button>
          </div>
        </Frame>
      </div>

      <Frame title="Cash and MRR so far"><CashChart history={s.history} height={220} /></Frame>
      {i >= n && (
        <Frame hot="accent">
          <p className="display text-2xl">The expert finished with {usd(game.result.founderPayout)} ({game.result.outcome}).</p>
          <p className="mt-1 text-sm text-dim">That is today's par. Can you beat it?</p>
          <Button onClick={onPlay} className="mt-4">Play today's company</Button>
        </Frame>
      )}
    </div>
  );
}
