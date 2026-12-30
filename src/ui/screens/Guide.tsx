import { GLOSSARY } from '../components/Learn';
import { Button, Eyebrow, Frame } from '../components/ui';
import { SpriteIcon } from '../pixel/scenes';
import { COIN, FLAME, FOUNDER, ICONS } from '../pixel/sprites';

const NUMBERS = [
  { sprite: COIN, name: 'Cash', game: 'Cash', plain: 'The money in the bank. If it hits zero, the game is over.' },
  { sprite: FLAME[0], name: 'Months left', game: 'Runway', plain: 'How long your cash will last at the rate you are spending. This is the big burning fuse at the top.' },
  { sprite: ICONS.hire, name: 'Monthly income', game: 'MRR', plain: 'What all your customers pay you each month. Grow this and everything else gets easier.' },
];

const RULES = [
  ['Never let the fuse go red.', 'Under 6 months of cash left, stop spending: cut ads, raise prices or ask investors early.'],
  ['Grow your monthly income.', 'Sales reps, partnerships and ads all bring customers. More customers means more money every month.'],
  ['Spend only what you can afford.', 'Each card shows the months you will have left after you play it. Early on, keep that above 12.'],
  ['Ask investors while things go well.', 'Pitch when you are growing and still have 6 or more months of cash. Desperate founders get worse deals.'],
  ['Do not sit still.', 'A company that stops growing loses its best people. Safe play keeps you alive but leaves you with little.'],
];

const FIRST_GAME = [
  'Pick Easy. You get more cash and a tip on every card.',
  'Month 1: play Integration partnership and Hire sales rep. Both bring customers.',
  'Watch the fuse. If it turns yellow, play cards that save cash for a month or two.',
  'When monthly income passes about $15k and is climbing, play Pitch investors.',
  'From month 24, if a buyer offers a big price, think about selling.',
];

/** The handful of words you will meet in your first game. */
const STARTER_WORDS = ['Runway', 'Net burn', 'MRR and ARR', 'Churn', 'Quality', 'Morale', 'Dilution', 'Exit offer'];

export function GuideScreen({ onPlay }: { onPlay: () => void }) {
  const starter = GLOSSARY.filter(([k]) => STARTER_WORDS.includes(k));
  const rest = GLOSSARY.filter(([k]) => !STARTER_WORDS.includes(k));
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-4">
        <div className="frame p-3"><SpriteIcon sprite={FOUNDER[0]} scale={5} /></div>
        <div>
          <Eyebrow>No finance knowledge needed</Eyebrow>
          <h1 className="display text-4xl">Understand the game</h1>
        </div>
      </div>

      <Frame title="The game in one line">
        <p className="max-w-3xl text-lg">Keep your company alive for 36 months and grow it, so you take home as much as possible at the end.</p>
      </Frame>

      <Frame title="Three numbers to watch">
        <div className="grid gap-3 md:grid-cols-3">
          {NUMBERS.map((n) => (
            <div key={n.name} className="bg-panel2 p-3">
              <div className="flex items-center gap-2"><SpriteIcon sprite={n.sprite} scale={3} /><span className="display text-xl">{n.name}</span></div>
              <p className="mt-2 text-sm">{n.plain}</p>
              <p className="pix mt-2 text-[10px] uppercase text-dim">In the game: {n.game}</p>
            </div>
          ))}
        </div>
      </Frame>

      <Frame title="Five rules to win">
        <ol className="grid list-decimal gap-2 pl-5 text-sm">
          {RULES.map(([k, v]) => <li key={k}><b>{k}</b> {v}</li>)}
        </ol>
      </Frame>

      <Frame title="Your first game">
        <ol className="grid list-decimal gap-2 pl-5 text-sm">{FIRST_GAME.map((x) => <li key={x}>{x}</li>)}</ol>
      </Frame>

      <Frame title="Words you will see">
        <dl className="grid gap-3 text-sm md:grid-cols-2">
          {starter.map(([k, v]) => <div key={k}><dt className="pix text-[11px] uppercase text-accent">{k}</dt><dd className="mt-0.5 text-dim">{v}</dd></div>)}
        </dl>
        <details className="mt-4 text-sm">
          <summary className="pix cursor-pointer text-[11px] uppercase text-cyan">More words, for later</summary>
          <dl className="mt-3 grid gap-3 md:grid-cols-2">
            {rest.map(([k, v]) => <div key={k}><dt className="pix text-[11px] uppercase text-accent">{k}</dt><dd className="mt-0.5 text-dim">{v}</dd></div>)}
          </dl>
        </details>
      </Frame>

      <div className="flex flex-wrap gap-3">
        <Button onClick={onPlay}>Start playing</Button>
        <a href="#/mechanics" className="btn btn-ghost">How everything works</a>
      </div>
    </div>
  );
}
