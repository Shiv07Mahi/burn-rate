import { useMemo } from 'react';
import { EVENTS, LEVELS, LEVEL_BY_ID, MAX_STARS, MODES, MOVE_IDS, SECTORS, TRAITS, dailyConfig, dailySeed, levelUnlocked, monthMath, mrrOf, newGame, runwayMonths, totalStars } from '../../engine';
import stats from '../../sim-stats.json';
import { useProgress } from '../progress';
import type { ChallengeLink } from '../App';
import { Button, Eyebrow, Frame } from '../components/ui';
import { months, usd } from '../format';
import { HeroScene, SpriteIcon } from '../pixel/scenes';
import { COIN, FLAME, ICONS, SWEAT } from '../pixel/sprites';
import { todayUtc, type SavedRun } from '../storage';
import type { Route } from '../App';
import { ModePicker, type StartKind } from '../components/ModePicker';
import type { GameConfig } from '../../engine';

export function HomeScreen({ onCampaign, onStart, run, onResume, onGo, challenge, onChallenge, onDismissChallenge }: {
  onCampaign: () => void; onStart: (kind: StartKind, config: GameConfig) => void; run: SavedRun | null; onResume: () => void; onGo: (r: Route) => void;
  challenge: ChallengeLink | null; onChallenge: (c: ChallengeLink) => void; onDismissChallenge: () => void;
}) {
  const today = todayUtc();
  const s = useMemo(() => newGame(dailySeed(today), dailyConfig('medium', today)), [today]);
  const progress = useProgress();
  const recent = progress.history.slice(0, 5);
  const runway = runwayMonths(s.cash, monthMath(s, 0).runwayBurn);

  const resumable = run && run.decisions.length > 0;

  return (
    <div className="grid gap-14">
      {challenge && (
        <Frame hot="fire" className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Eyebrow>Challenge</Eyebrow>
              <p className="display mt-1 text-2xl">{challenge.name} took home {usd(challenge.payout)} on this company. Can you beat it?</p>
              <p className="text-sm text-dim">Same company, same luck, {MODES[challenge.config.mode].name} mode{challenge.config.sector ? `, ${SECTORS[challenge.config.sector].name}` : ''}.</p>
            </div>
            <div className="flex gap-3">
              <Button kind="fire" onClick={() => onChallenge(challenge)} testId="accept-challenge">Take the challenge</Button>
              <Button kind="ghost" onClick={onDismissChallenge}>Not now</Button>
            </div>
          </div>
        </Frame>
      )}
      {/* Hero */}
      <section className="relative -mx-4 -mt-6 overflow-hidden">
        <div className="scanlines absolute inset-0">
          <HeroScene className="object-cover" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-ink/85 via-ink/40 to-ink/10" aria-hidden="true" />
        <div className="relative mx-auto grid min-h-[560px] max-w-6xl items-center gap-8 px-4 py-14 lg:grid-cols-[1.25fr_1fr]">
          <div className="max-w-xl">
            <Eyebrow>A startup survival game · daily seed</Eyebrow>
            <h1 className="hero-title display mt-3 text-5xl leading-[0.95] sm:text-7xl">
              Run a startup.<br /><span className="text-fire">Don't run out<br />of money.</span>
            </h1>
            <p className="hero-sub mt-5 max-w-md text-base text-fg/90 sm:text-lg">
              36 months. Two moves a month. Real cash flow, real cap tables, real dilution. Everyone gets the same company today.
            </p>
            {resumable && (
              <div className="mt-6">
                <Button onClick={onResume} testId="resume">Resume{run!.config?.level && LEVEL_BY_ID[run!.config.level] ? ` level ${LEVEL_BY_ID[run!.config.level].n}` : ''} · month {run!.decisions.length + 1}</Button>
              </div>
            )}
            <div className="frame mt-6 bg-panel/90 p-4">
              <ModePicker onStart={onStart} />
            </div>
            <CampaignStrip onOpen={onCampaign} />
          </div>
          <Frame className="bg-panel/95" title={<span>Today's company · <span className="num normal-case">{today}</span></span>}>
            <div className="display text-3xl">{s.company.name}</div>
            <div className="text-sm text-dim">{s.company.product}</div>
            <div className="pix mt-2 flex flex-wrap gap-2 text-[10px] uppercase">
              <span className="bg-panel2 px-2 py-0.5 text-cyan">{SECTORS[s.config.sector ?? 'saas'].name}</span>
              <span className="bg-panel2 px-2 py-0.5 text-warn" title={TRAITS[s.trait].blurb}>{TRAITS[s.trait].name}</span>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <Stat k="Cash" v={usd(s.cash)} />
              <Stat k="Runway" v={`${months(runway)} mo`} tone="text-accent" />
              <Stat k="MRR" v={usd(mrrOf(s))} />
              <Stat k="Customers" v={`${Math.round(s.customers)} at ${usd(s.arpu)}`} />
            </dl>
            <div className="mt-5 border-t-2 border-line pt-4">
              <div className="pix mb-2 flex justify-between text-[11px] uppercase text-dim"><span>Your last runs</span>{progress.streak > 0 && <span className="text-fire">🔥 {progress.streak} day streak</span>}</div>
              {recent.length > 0 ? (
                <ol className="grid gap-1 text-sm">
                  {recent.map((r) => (
                    <li key={r.id} className="flex justify-between gap-3">
                      <span className="truncate"><span className="num mr-2 text-dim">{r.date.slice(5)}</span>{r.company}</span>
                      <span className="num">{r.outcome === 'dead' ? `died m${r.month}` : usd(r.payout)}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-dim">Your runs show up here, and in History, for 30 days.</p>
              )}
              <button className="pix mt-3 text-[10px] uppercase text-cyan hover:underline" onClick={() => onGo('expert')}>▸ Watch the expert play today's company</button>
            </div>
          </Frame>
        </div>
      </section>

      {/* Stat strip */}
      <section className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <Big n={`${stats.randomAlive}%`} label={`of ${stats.games.toLocaleString('en-US')} random founders on Medium didn't go broke`} tone="text-fire" />
        <Big n={String(MOVE_IDS.length)} label="moves, from hiring to venture debt" />
        <Big n={String(EVENTS.length)} label="things that can go wrong, or right" />
        <Big n={String(LEVELS.length)} label={`campaign levels and ${MAX_STARS} stars, from the garage to the exit`} tone="text-warn" />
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
            Burn Rate runs that math, plus a monthly cash flow model, unit economics and a full exit waterfall, in one pure TypeScript engine. Every challenge link replays the same company with the same luck, so scores compare fairly.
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

/** The campaign on the home page: where you are and a button to carry on. */
function CampaignStrip({ onOpen }: { onOpen: () => void }) {
  const progress = useProgress();
  const stars = progress.levels ?? {};
  const total = totalStars(stars);
  const next = LEVELS.find((l) => levelUnlocked(stars, l.n) && !(stars[l.id] >= 1));
  return (
    <button onClick={onOpen} data-testid="open-campaign" className="frame campaign-strip mt-4 grid w-full gap-2 bg-panel/90 p-3 text-left hover:bg-panel2 sm:grid-cols-[1fr_auto] sm:items-center">
      <span>
        <span className="pix text-[10px] uppercase text-warn">Campaign · 10 levels · ★ {total} / {MAX_STARS}</span>
        <span className="display block text-lg leading-tight">{next ? `Level ${next.n}: ${next.name}` : 'Every level cleared. Go for three stars.'}</span>
        <span className="block text-xs text-dim">{next ? next.brief : 'Replay any level for a better score.'}</span>
      </span>
      <span className="flex items-center gap-1 sm:flex-col sm:items-end" aria-hidden="true">
        <span className="flex gap-1">{LEVELS.map((l) => <span key={l.id} className={`h-2.5 w-2.5 ${(stars[l.id] ?? 0) >= 1 ? 'bg-warn' : levelUnlocked(stars, l.n) ? 'bg-cyan blink' : 'bg-panel2'}`} />)}</span>
        <span className="pix text-[10px] uppercase text-cyan">{next && next.n > 1 ? 'Continue ▸' : next ? 'Start ▸' : 'Open map ▸'}</span>
      </span>
    </button>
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
