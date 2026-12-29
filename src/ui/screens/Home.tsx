import { useEffect, useMemo, useState } from 'react';
import { dailySeed, monthMath, mrrOf, newGame, runwayMonths } from '../../engine';
import { fetchLeaderboard } from '../api';
import { Button, Panel } from '../components/Panel';
import { months, usd } from '../format';
import { dailyDone, deviceId, todayUtc, yesterdayUtc, type SavedRun } from '../storage';

export function HomeScreen({ onStart, run, onResume, onLeaderboard, onHow }: {
  onStart: (m: 'daily' | 'practice') => void; run: SavedRun | null; onResume: () => void; onLeaderboard: () => void; onHow: () => void;
}) {
  const today = todayUtc();
  const s = useMemo(() => newGame(dailySeed(today)), [today]);
  const runway = runwayMonths(s.cash, monthMath(s, 0).runwayBurn);
  const done = dailyDone(today);
  const [yesterdayTop, setYesterdayTop] = useState<string | null>(null);

  useEffect(() => {
    fetchLeaderboard(yesterdayUtc(), deviceId())
      .then((lb) => {
        const top = lb.top[0];
        if (top) setYesterdayTop(`${top.nickname}: ${top.outcome === 'dead' ? `died in month ${top.month}` : usd(top.payout)}`);
      })
      .catch(() => setYesterdayTop(null));
  }, []);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Run a startup for 36 months.<br /><span className="text-dim">Don't run out of cash.</span></h1>
        <p className="mt-4 max-w-prose text-dim">
          Each month you pick 2 of 4 moves, handle whatever goes wrong, and decide when to raise money and on what terms.
          Everyone gets the same company and the same luck each day. Your score is what you walk away with after the exit waterfall.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {run && run.decisions.length > 0 ? (
            <Button onClick={onResume} testId="resume">Resume your run (month {run.decisions.length + 1})</Button>
          ) : null}
          <Button onClick={() => onStart('daily')} kind={run && run.decisions.length ? 'ghost' : 'primary'} testId="play-daily">
            {done ? "Replay today's company (practice)" : "Play today's company"}
          </Button>
          <Button onClick={() => onStart('practice')} kind="ghost" testId="play-practice">Practice on a random company</Button>
        </div>
        <ul className="mt-8 grid gap-3 text-sm text-dim sm:grid-cols-3">
          <li><span className="text-fg">36 turns.</span> One month each, about 10 minutes a game.</li>
          <li><span className="text-fg">Real math.</span> Every number has its formula in a tooltip.</li>
          <li><span className="text-fg">Daily seed.</span> First finished run of the day goes on the board.</li>
        </ul>
        <div className="mt-6 flex gap-4 text-sm">
          <button className="text-accent underline-offset-4 hover:underline" onClick={onHow}>How the engine works</button>
          <button className="text-accent underline-offset-4 hover:underline" onClick={onLeaderboard}>Today's leaderboard</button>
        </div>
      </div>
      <Panel title={`Today's company · ${today}`}>
        <div className="text-2xl font-semibold">{s.company.name}</div>
        <div className="text-dim">{s.company.product}</div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-dim">Cash</dt><dd className="num text-lg">{usd(s.cash)}</dd></div>
          <div><dt className="text-dim">Runway</dt><dd className="num text-lg">{months(runway)} months</dd></div>
          <div><dt className="text-dim">MRR</dt><dd className="num text-lg">{usd(mrrOf(s))}</dd></div>
          <div><dt className="text-dim">Customers</dt><dd className="num text-lg">{Math.round(s.customers)} at {usd(s.arpu)}/mo</dd></div>
        </dl>
        <div className="mt-4 border-t border-line pt-3 text-sm text-dim">
          Yesterday's top score: <span className="text-fg">{yesterdayTop ?? 'not available'}</span>
        </div>
      </Panel>
    </div>
  );
}
