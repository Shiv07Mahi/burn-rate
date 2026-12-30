import { GLOSSARY } from '../components/Learn';
import { Button, Eyebrow, Frame } from '../components/ui';
import { SpriteIcon } from '../pixel/scenes';
import { COIN, FLAME, FOUNDER, ICONS, SWEAT } from '../pixel/sprites';

const NUMBERS = [
  { sprite: COIN, name: 'Cash', plain: 'The money in your bank account. When it reaches zero, the game is over.', example: 'You start with about $500k.' },
  { sprite: FLAME[0], name: 'Burn', plain: 'How much more you spend than you earn each month. Salaries, ads and servers minus what customers pay.', example: 'Spend $35k, earn $8k: burn is $27k a month.' },
  { sprite: FLAME[1], name: 'Runway', plain: 'How many months until the money runs out: cash divided by burn. This is the fuse at the top of the screen.', example: '$540k / $27k a month = 20 months.' },
  { sprite: ICONS.hire, name: 'MRR', plain: 'Monthly recurring revenue: what all your customers pay you every month. Investors care most about how fast it grows.', example: '40 customers paying $200 = $8k MRR.' },
  { sprite: SWEAT, name: 'Churn', plain: 'The share of customers who cancel each month. A leaky bucket: you need new customers just to stand still.', example: '4% churn loses about a third of customers in a year.' },
];

const HOW_TO_WIN = [
  'Watch the fuse first. If runway drops under 9 months, cut costs or raise money before it is urgent. Investors pay less when you are desperate.',
  'Grow MRR steadily. Investors want MRR up 25% or more every 3 months before they write a cheque.',
  'Keep the product good. The market expects better every month, and a weak product loses customers.',
  'Spend on growth only when it pays back. If a customer is worth more than 3 times what it costs to win them, ads and sales reps pay for themselves.',
  'Raise money to grow, not to survive. Pitch with 6 or more months of cash left.',
  'Do not ask too much in the valuation duel. Around the market price, most VCs say yes. Far above it, they all walk.',
  'Your score is what you take home. A huge valuation with nasty terms can pay you less than a smaller, clean deal.',
  'Playing too safe is a trap. A company that stops growing loses its people, and a zombie at month 36 is worth little.',
];

const MISTAKES = [
  ['Hiring too early', 'A new hire costs from day one and helps only after 2 months. Two hires in month 1 can halve your runway.'],
  ['Buying growth with ads you cannot afford', 'Ads get more expensive the more you spend. Check LTV : CAC on the numbers panel first.'],
  ['Raising prices again and again', 'Every price rise spikes churn for 2 months and slows signups.'],
  ['Cutting founder pay for too long', 'After 6 months your co-founder walks out, and your savings run dry.'],
  ['Pitching when the numbers are weak', 'A failed round makes the next one harder and puts investors off for months.'],
  ['Picking the biggest headline valuation', 'A 2x participating preference means investors take double their money first, then a share of what is left.'],
];

export function GuideScreen({ onPlay }: { onPlay: () => void }) {
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-4">
        <div className="frame p-3"><SpriteIcon sprite={FOUNDER[0]} scale={5} /></div>
        <div>
          <Eyebrow>No finance background needed</Eyebrow>
          <h1 className="display text-4xl">Understand the game</h1>
        </div>
      </div>

      <Frame title="What you are doing">
        <p className="max-w-3xl">You run a small software company for 36 months. Every month you decide how to spend money: hire people, buy ads, change prices, build features or raise money from investors. Things go wrong along the way. The goal is to still be alive at the end, or to sell the company, and to walk away with as much money as you can.</p>
      </Frame>

      <Frame title="The five numbers that matter">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {NUMBERS.map((n) => (
            <div key={n.name} className="bg-panel2 p-3">
              <div className="flex items-center gap-2"><SpriteIcon sprite={n.sprite} scale={3} /><span className="display text-xl">{n.name}</span></div>
              <p className="mt-2 text-sm">{n.plain}</p>
              <p className="num mt-2 text-xs text-cyan">{n.example}</p>
            </div>
          ))}
        </div>
      </Frame>

      <Frame title="How to win">
        <ol className="grid list-decimal gap-2 pl-5 text-sm">{HOW_TO_WIN.map((x) => <li key={x}>{x}</li>)}</ol>
      </Frame>

      <Frame title="A first game, step by step">
        <ol className="grid list-decimal gap-2 pl-5 text-sm">
          <li>Pick Easy. You get more cash and the advisor explains every card.</li>
          <li>In month 1, play an integration partnership or raise your price. Both bring in money without adding much burn.</li>
          <li>Hire one engineer when quality is close to the market bar, shown in the numbers panel.</li>
          <li>Once MRR passes $15k and has grown 25% in 3 months, pitch investors.</li>
          <li>In the valuation duel, start near the market multiple. Take the clean term sheet unless the numbers say otherwise.</li>
          <li>After raising, keep an eye on the board target on the left. Miss it twice and you are out.</li>
          <li>From month 24, think hard about any exit offer above 5x revenue.</li>
        </ol>
      </Frame>

      <Frame title="Common mistakes">
        <dl className="grid gap-3 text-sm md:grid-cols-2">{MISTAKES.map(([k, v]) => <div key={k}><dt className="font-semibold text-fire">{k}</dt><dd className="text-dim">{v}</dd></div>)}</dl>
      </Frame>

      <Frame title="Founder's dictionary">
        <dl className="grid gap-3 text-sm md:grid-cols-2">
          {GLOSSARY.map(([k, v]) => <div key={k}><dt className="pix text-[11px] uppercase text-accent">{k}</dt><dd className="mt-0.5 text-dim">{v}</dd></div>)}
        </dl>
      </Frame>

      <div className="flex flex-wrap gap-3">
        <Button onClick={onPlay}>Start playing</Button>
        <a href="#/mechanics" className="btn btn-ghost">See every mechanic</a>
      </div>
    </div>
  );
}
