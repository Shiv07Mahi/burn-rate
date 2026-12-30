import { useEffect, useMemo, useState } from 'react';
import { EVENTS, MOVE_IDS, dailySeed, monthMath, mrrOf, newGame, runwayMonths } from '../../engine';
import stats from '../../sim-stats.json';
import { fetchLeaderboard, type LeaderRow } from '../api';
import { Button, Eyebrow, Frame } from '../components/ui';
import { months, usd } from '../format';
import { HeroScene, SpriteIcon } from '../pixel/scenes';
import { COIN, FLAME, ICONS, SWEAT } from '../pixel/sprites';
import { dailyDone, deviceId, todayUtc, type SavedRun } from '../storage';
import type { Route } from '../App';

export function HomeScreen({ onStart, run, onResume, onGo }: {
  onStart: (m: 'daily' | 'practice') => void; run: SavedRun | null; onResume: () => void; onGo: (r: Route) => void;
}) {
  const today = todayUtc();
  const s = useMemo(() => newGame(dailySeed(today)), [today]);
  const runway = runwayMonths(s.cash, monthMath(s, 0).runwayBurn);
  const done = dailyDone(today);
  const [top, setTop] = useState<LeaderRow[] | null>(null);

  useEffect(() => {
    fetchLeaderboard(today, deviceId())
      .then((lb) => setTop(lb.top.slice(0, 5)))
      .catch(() => setTop(null));
  }, [today]);

  const resumable = run && run.decisions.length > 0;

  return (
    <div className="grid gap-14">
      {/* Hero */}
      <section className="relative -mx-4 -mt-6 overflow-hidden">
        <div className="scanlines absolute inset-0">
          <HeroScene className="object-cover" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-ink/85 via-ink/40 to-ink/10" aria-hidden="true" />
        <div className="relative mx-auto grid min-h-[560px] max-w-6xl items-center gap-8 px-4 py-14 lg:grid-cols-[1.25fr_1fr]">
          <div className="max-w-xl">
            <Eyebrow>A startup survival game · daily seed</Eyebrow>
            <h1 className="display mt-3 text-5xl leading-[0.95] sm:text-7xl" style={{ textShadow: '4px 4px 0 #0b0d1a' }}>
              Run a startup.<br /><span className="text-fire">Don't run out<br />of money.</span>
            </h1>
            <p className="mt-5 max-w-md text-base text-fg/90 sm:text-lg" style={{ textShadow: '2px 2px 0 #0b0d1a' }}>
              36 months. Two moves a month. Real cash flow, real cap tables, real dilution. Everyone gets the same company today.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              {resumable ? (
                <Button onClick={onResume} testId="resume">Resume · month {run!.decisions.length + 1}</Button>
              ) : (
                <Button onClick={() => onStart('daily')} testId="play-daily">{done ? "Replay today's company" : "Play today's company"}</Button>
              )}
              {resumable && <Button kind="ghost" onClick={() => onStart('daily')} testId="play-daily">{done ? "Replay today's" : "New daily run"}</Button>}
              <Button kind="ghost" onClick={() => onStart('practice')} testId="play-practice">Practice run</Button>
            </div>
            {done && <p className="pix mt-3 text-[11px] uppercase text-dim">You finished today's run. Replays are practice.</p>}
          </div>
          <Frame className="bg-panel/95" title={<span>Today's company · <span className="num normal-case">{today}</span></span>}>
            <div className="display text-3xl">{s.company.name}</div>
            <div className="text-sm text-dim">{s.company.product}</div>
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <Stat k="Cash" v={usd(s.cash)} />
              <Stat k="Runway" v={`${months(runway)} mo`} tone="text-accent" />
              <Stat k="MRR" v={usd(mrrOf(s))} />
              <Stat k="Customers" v={`${Math.round(s.customers)} at ${usd(s.arpu)}`} />
            </dl>
            <div className="mt-5 border-t-2 border-line pt-4">
              <div className="pix mb-2 text-[11px] uppercase text-dim">Today's board</div>
              {top && top.length > 0 ? (
                <ol className="grid gap-1 text-sm">
                  {top.map((r) => (
                    <li key={r.rank} className="flex justify-between gap-3">
                      <span><span className="num mr-2 text-dim">{r.rank}</span>{r.nickname}</span>
                      <span className="num">{r.outcome === 'dead' ? `died m${r.month}` : usd(r.payout)}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-dim">{top ? 'Nobody has finished today yet. Be first.' : 'The board loads once the site is live.'}</p>
              )}
            </div>
          </Frame>
        </div>
      </section>

      {/* Stat strip */}
      <section className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <Big n={`${stats.randomReachedMonth36}%`} label={`of ${stats.games.toLocaleString('en-US')} random founders reached month 36`} tone="text-fire" />
        <Big n={String(MOVE_IDS.length)} label="moves, from hiring to venture debt" />
        <Big n={String(EVENTS.length)} label="things that can go wrong, or right" />
        <Big n="36" label="months to survive, one turn each" tone="text-accent" />
      </section>

      {/* How it plays */}
      <section>
        <Eyebrow>How it plays</Eyebrow>
        <h2 className="display mt-2 text-3xl sm:text-4xl">Three things kill startups. You will meet all of them.</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <Step n="01" sprite={ICONS.hire} title="Spend it right" text="Every month you get 4 moves and play 2. Hire, buy ads, raise prices, ship features. Each card shows what it does to your burn before you commit." />
          <Step n="02" sprite={SWEAT} title="Survive the market" text="Engineers quit. Rivals copy you. You go viral and the servers melt. The market expects a better product every month, and your team has a breaking point." />
          <Step n="03" sprite={COIN} title="Raise without losing it" text="Investors judge your growth and burn. Raise too early and you give the company away. Too late and you are dead. Some term sheets are traps." />
        </div>
      </section>

      {/* Engine */}
      <section className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <Eyebrow>The engine is real</Eyebrow>
          <h2 className="display mt-2 text-3xl sm:text-4xl">A $3M valuation is not $3M.</h2>
          <p className="mt-4 text-dim">
            On a $1M seed at $3M pre-money, investors make you grow the option pool first. You drop from 85% to 58.2%, and your existing shares were really priced at $2.74M.
            Burn Rate runs that math, plus a monthly cash flow model, unit economics and a full exit waterfall, in one pure TypeScript engine. The server replays every leaderboard run with it, so nobody can fake a score.
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <Button kind="ghost" onClick={() => onGo('engine')}>See every formula</Button>
            <Button kind="ghost" onClick={() => onGo('about')}>Who built this</Button>
          </div>
        </div>
        <Frame>
          <pre className="num overflow-x-auto text-[13px] leading-relaxed text-fg/90">{`net burn   = opex + COGS - MRR
runway     = cash / monthly burn
LTV        = price x margin / churn
G          = MRR now / MRR 3 months ago
pre-money  = ARR x 20 x f(growth) x f(burn) ...
pool_new   = (p* S - P0 (1-f)) / (1 - f - p*)
your exit  = what's left after debt
             and every preference`}</pre>
          <div className="mt-4 flex items-center gap-3 border-t-2 border-line pt-4 text-sm text-dim">
            <SpriteIcon sprite={FLAME[1]} scale={3} /> {stats.games.toLocaleString('en-US')} simulated founders per balance pass. The median random founder dies in month {stats.randomMedianDeathMonth}.
          </div>
        </Frame>
      </section>
    </div>
  );
}

function Stat({ k, v, tone = '' }: { k: string; v: string; tone?: string }) {
  return (
    <div>
      <dt className="pix text-[10px] uppercase text-dim">{k}</dt>
      <dd className={`num text-lg ${tone}`}>{v}</dd>
    </div>
  );
}

function Big({ n, label, tone = 'text-fg' }: { n: string; label: string; tone?: string }) {
  return (
    <div className="border-l-4 border-line pl-4">
      <div className={`display text-5xl ${tone}`}>{n}</div>
      <div className="mt-1 text-sm text-dim">{label}</div>
    </div>
  );
}

function Step({ n, sprite, title, text }: { n: string; sprite: string[]; title: string; text: string }) {
  return (
    <Frame className="h-full">
      <div className="flex items-center justify-between">
        <SpriteIcon sprite={sprite} scale={4} />
        <span className="display text-3xl text-line">{n}</span>
      </div>
      <h3 className="display mt-4 text-xl">{title}</h3>
      <p className="mt-2 text-sm text-dim">{text}</p>
    </Frame>
  );
}
