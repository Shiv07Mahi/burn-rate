import { EVENTS, MOVE_IDS } from '../../engine';
import stats from '../../sim-stats.json';
import { Button, Eyebrow, Frame } from '../components/ui';
import { SpriteIcon } from '../pixel/scenes';
import { COIN, FLAME, ICONS, TROPHY, type Sprite } from '../pixel/sprites';

const TECH = ['TypeScript', 'React', 'Vite', 'Tailwind', 'Canvas pixel art', 'Recharts', 'Vitest', 'fast-check', 'Playwright', 'Vercel Functions', 'Upstash Redis', 'Claude'];

const INSIDE: Array<{ n: string; title: string; text: string; sprite: Sprite }> = [
  { n: '01', title: 'The engine', sprite: FLAME[0], text: 'One pure TypeScript function moves the company forward a month: revenue, costs, customers, churn, quality and morale. The same code runs your game, the expert bot that sets each day\'s par, and the simulation harness.' },
  { n: '02', title: 'The market', sprite: ICONS.building, text: `${EVENTS.length} events, from a viral week to a security breach, plus a market that expects a better product every month. Fall behind it and customers leave faster.` },
  { n: '03', title: 'The money', sprite: COIN, text: 'Three VCs judge your growth, burn multiple and margin, then offer real term sheets. The option pool shuffle, liquidation preferences and a full exit waterfall decide what you actually walk away with.' },
  { n: '04', title: 'Same luck for everyone', sprite: TROPHY, text: 'Everyone plays the same company with the same luck each day. Challenge links replay a run exactly, and an expert bot plays every company to set the par.' },
];

const DATA: Array<[string, string]> = [
  ['Deterministic luck', 'Every random draw is keyed by seed, purpose and month, so a different move in month 7 never changes your luck in month 8.'],
  ['Seeded luck', 'Every random draw comes from a stream keyed by the day, its purpose and the month. A different move in month 7 never changes your luck in month 8.'],
  ['Balanced by simulation', `Six bots play ${stats.games.toLocaleString('en-US')} games each on every mode per balance pass. Every tunable number lives in one file.`],
  ['Every formula public', 'Cash flow, unit economics, valuation, dilution and the exit waterfall are all on the engine page, with live values.'],
];

export function AboutScreen({ onPlay }: { onPlay: () => void }) {
  return (
    <div className="grid gap-12">
      <section>
        <Eyebrow>About</Eyebrow>
        <h1 className="display mt-2 text-5xl">The builder</h1>
        <Frame className="mt-6 max-w-3xl">
          <div className="flex flex-wrap items-start gap-5">
            <div className="display grid h-20 w-20 shrink-0 place-items-center bg-accent text-3xl text-ink" aria-hidden="true">SM</div>
            <div className="min-w-0 flex-1">
              <h2 className="display text-3xl">Shiv Mehendiratta</h2>
              <div className="pix mt-1 text-[11px] uppercase text-accent">Creator · Design, engine and finance</div>
              <p className="mt-3 text-dim">
                Burn Rate turns the math that decides whether a startup lives into a game you can finish in ten minutes. Shiv also co-founded{' '}
                <a className="text-cyan underline underline-offset-4" href="https://serca.live" target="_blank" rel="noreferrer">Serca</a>, a market history platform.
              </p>
              <div className="pix mt-3 text-[11px] uppercase text-dim">Economics and Finance · University of Manchester · 2029</div>
              <div className="mt-4 flex flex-wrap gap-4 text-sm">
                <a className="text-cyan hover:underline" href="https://www.linkedin.com/in/shiv-mehendiratta" target="_blank" rel="noreferrer">↗ LinkedIn</a>
                <a className="text-cyan hover:underline" href="https://github.com/Shiv07Mahi/burn-rate" target="_blank" rel="noreferrer">↗ Source on GitHub</a>
                <a className="text-cyan hover:underline" href="https://serca.live" target="_blank" rel="noreferrer">↗ Serca</a>
              </div>
            </div>
          </div>
        </Frame>
      </section>

      <section className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
        {[
          [String(MOVE_IDS.length), 'moves'],
          [String(EVENTS.length), 'events'],
          ['36', 'months'],
          ['3', 'kinds of term sheet'],
          [stats.games.toLocaleString('en-US'), 'simulated founders'],
          [`${stats.randomAlive}%`, 'of random founders on Medium avoid going broke'],
        ].map(([n, l]) => (
          <div key={l} className="border-l-4 border-line pl-3">
            <div className="display text-4xl">{n}</div>
            <div className="text-sm text-dim">{l}</div>
          </div>
        ))}
      </section>

      <section>
        <Eyebrow>What's inside</Eyebrow>
        <h2 className="display mt-2 max-w-3xl text-3xl sm:text-4xl">A game on the outside. A real finance model underneath.</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {INSIDE.map((x) => (
            <Frame key={x.n}>
              <div className="flex items-center justify-between">
                <SpriteIcon sprite={x.sprite} scale={4} />
                <span className="display text-3xl text-line">{x.n}</span>
              </div>
              <h3 className="display mt-3 text-2xl">{x.title}</h3>
              <p className="mt-2 text-sm text-dim">{x.text}</p>
            </Frame>
          ))}
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <Eyebrow>No made-up scores</Eyebrow>
          <h2 className="display mt-2 text-3xl sm:text-4xl">How the numbers work</h2>
        </div>
        <div className="grid gap-4">
          {DATA.map(([k, v]) => (
            <div key={k} className="border-b-2 border-line pb-4">
              <div className="pix text-[11px] uppercase text-accent">{k}</div>
              <p className="mt-1 text-sm text-dim">{v}</p>
            </div>
          ))}
          <ul className="flex flex-wrap gap-2 pt-2">
            {TECH.map((t) => <li key={t} className="pix bg-panel2 px-2 py-1 text-[10px] uppercase text-dim">{t}</li>)}
          </ul>
        </div>
      </section>

      <Frame hot="accent" className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="display text-2xl">Think you can last 36 months?</div>
          <p className="text-sm text-dim">Today's company is the same for everyone.</p>
        </div>
        <Button onClick={onPlay}>Play today's company</Button>
      </Frame>
    </div>
  );
}
