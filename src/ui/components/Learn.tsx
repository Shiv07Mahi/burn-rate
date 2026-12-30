import { useState } from 'react';
import { advise, type GameState, type Turn } from '../../engine';
import { FLAME, FOUNDER, ICONS, SWEAT, COIN } from '../pixel/sprites';
import { SpriteIcon } from '../pixel/scenes';
import { Button, Modal } from './ui';

export const GLOSSARY: Array<[string, string]> = [
  ['Runway', 'How many months until your bank account hits zero if nothing changes. It is the fuse at the top of the screen. When it burns out, the company dies.'],
  ['Net burn', 'Money going out each month minus money coming in. While burn is positive, your cash shrinks.'],
  ['Default alive', 'You bring in more than you spend, so you could survive forever at this pace.'],
  ['MRR and ARR', 'Monthly recurring revenue: what customers pay you every month. ARR is MRR times 12.'],
  ['Churn', 'The share of customers who cancel each month. 4% a month means you lose about a third of them in a year.'],
  ['CAC', 'Customer acquisition cost: what you spend on ads and sales to win one customer.'],
  ['LTV', 'Lifetime value: what one customer pays you, after costs, before they leave.'],
  ['LTV to CAC', 'If a customer is worth more than 3 times what they cost to win, spending on growth pays for itself.'],
  ['Payback', 'Months until a new customer has paid back what it cost to win them.'],
  ['Burn multiple', 'Dollars burned for every new dollar of MRR. Under 2 is efficient. Investors care a lot.'],
  ['Quality', 'How good the product is. Higher quality wins more customers and keeps them longer. The market expects a little more every month.'],
  ['Morale', 'How the team feels. Low morale slows the product down, and under 25 people start quitting.'],
  ['Pre-money and post-money', 'What investors say the company is worth before their cash goes in, and after.'],
  ['Dilution', 'When you sell new shares to investors, your slice of the company gets smaller.'],
  ['Option pool', 'Shares set aside for employees. Investors make you create it before they invest, so it comes out of your stake, not theirs.'],
  ['Liquidation preference', 'At a sale, investors get their money back first (1x), or double (2x), before you see anything.'],
  ['Participating', 'A participating investor takes their preference and then a share of what is left too. It is the expensive kind.'],
  ['Zombie', 'Alive at month 36 but barely grew. Worth little.'],
];

export function Glossary({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Founder's dictionary" kicker="Plain English">
      <dl className="grid gap-3 text-sm">
        {GLOSSARY.map(([k, v]) => (
          <div key={k}>
            <dt className="pix text-[11px] uppercase text-accent">{k}</dt>
            <dd className="mt-0.5 text-dim">{v}</dd>
          </div>
        ))}
      </dl>
      <Button onClick={onClose} className="mt-5" testId="glossary-close">Back to work</Button>
    </Modal>
  );
}

const STEPS = [
  { sprite: FOUNDER[0], title: 'You are the founder', text: 'You run a small software company. You have cash in the bank and bills every month. Last 36 months, then sell or value the company for as much as you can.' },
  { sprite: FLAME[0], title: 'The fuse is your runway', text: 'Runway is cash divided by monthly burn: the months you have left. It turns yellow under 12 months and red under 6. If it hits zero, you are out.' },
  { sprite: ICONS.hire, title: 'Up to two moves a month', text: 'Each month you get 4 cards and play up to 2. Every card shows what it will do to your burn and runway before you commit. Keys 1 to 4 pick, Enter ends the month.' },
  { sprite: SWEAT, title: 'Things will go wrong', text: 'Random events hit: an engineer quits, a rival copies you, you go viral. Every choice costs something. Keep the team happy, or they leave.' },
  { sprite: COIN, title: 'Raising money costs you', text: 'Pitch investors when your numbers look good. A round takes 2 months. Every round shrinks your slice, and some term sheets are traps. Your score is what you walk away with.' },
];

export function Briefing({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <Modal title={step.title} kicker={`Briefing ${i + 1} of ${STEPS.length}`} label="Founder briefing">
      <div className="flex items-start gap-4">
        <div className="frame shrink-0 p-3"><SpriteIcon sprite={step.sprite} scale={5} /></div>
        <p className="text-dim">{step.text}</p>
      </div>
      <div className="mt-6 flex items-center justify-between gap-3">
        <div className="flex gap-1" aria-hidden="true">
          {STEPS.map((_, k) => <span key={k} className={`h-2 w-5 ${k <= i ? 'bg-accent' : 'bg-panel2'}`} />)}
        </div>
        <div className="flex gap-3">
          {!last && <Button kind="ghost" onClick={onDone} testId="briefing-skip">Skip</Button>}
          <Button onClick={() => (last ? onDone() : setI(i + 1))} testId="briefing-next">{last ? 'Start month 1' : 'Next'}</Button>
        </div>
      </div>
    </Modal>
  );
}

const TONE = { info: 'text-cyan', good: 'text-accent', warn: 'text-warn', danger: 'text-danger' } as const;

export function Advisor({ s, turn }: { s: GameState; turn: Turn }) {
  const a = advise(s, turn);
  return (
    <div className="flex items-start gap-3" aria-live="polite">
      <div className="shrink-0 bg-panel2 p-1.5"><SpriteIcon sprite={FOUNDER[0].map((r) => r.replace(/p/g, 'y').replace(/P/g, 'Y'))} scale={3} label="Advisor" /></div>
      <div className="min-w-0">
        <div className={`pix text-[11px] uppercase ${TONE[a.tone]}`}>Advisor · {a.title}</div>
        <p className="mt-1 text-sm text-fg/90">{a.text}</p>
      </div>
    </div>
  );
}
