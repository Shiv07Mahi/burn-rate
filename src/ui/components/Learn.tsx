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
  ['Revenue multiple', 'How investors and buyers price a startup: a number times its yearly revenue. 20x on $200k ARR is a $4M valuation.'],
  ['Valuation duel', 'When VCs want in, you name your price as a revenue multiple. Each VC has a hidden top price. Ask above it and that VC walks.'],
  ['Board', 'After you raise, your lead investor joins your board. They set an MRR target for the next 6 months and vote on big moves.'],
  ['Strike', 'A missed board target. Two strikes and the board fires you as CEO. You keep your shares, but the company is sold off cheap.'],
  ['Board confidence', 'How much your board trusts you. It is the chance they approve a big move like debt, a price cut, a layoff or an enterprise push.'],
  ['Exit offer', 'From month 24, buyers may offer to buy you for a multiple of ARR. Take it and the game ends with that sale.'],
  ['Market era', 'The economy you play in. A boom makes money cheap and buyers keen. Rate hikes and crashes make everything harder. Eras here are made-up scenarios inspired by real periods, not historical data.'],
  ['Rival', 'In rival games, a computer startup chases the same customers. Whoever has the better product wins a bigger share of new signups.'],
  ['Sector', 'The kind of business: B2B software, a consumer app, fintech or hardware. Each has different prices, margins, churn and investor appetite.'],
  ['Company quirk', 'Something special about today\'s company, like one customer paying 40% of the revenue, or a great product with no sales team.'],
  ['Hire trait', 'Every hire has a personality. A 10x engineer does twice the work but wears the team out. A mentor does a bit less but lifts everyone.'],
  ['Savings', 'Your own money. While founder salaries are cut, you pay your rent from it. When it runs out, salaries come back.'],
  ['Stagnation', 'Growing less than 15% in 6 months. Good people leave a company that is not going anywhere.'],
  ['Pivot', 'Changing the market you sell to. You lose customers, but the product and growth reset in your favour. Once per game.'],
  ['IPO', 'Going public on a stock exchange. Reach $3M of yearly revenue by month 36 and you get a bigger valuation.'],
  ['Par', 'What the expert bot made on the same company with the same luck. Beat it and you played better than a computer that plans 6 months ahead.'],
  ['VC personality', 'Patient VCs pay fair and forgive a short runway. Sharks say yes often but pay less. Hype chasers pay up for fast growth.'],
];

/** When each move tends to be a good idea. Easy mode shows these on every card. */
export const MOVE_HINTS: Record<string, string> = {
  hire_engineer: 'Good when quality is near or below the market bar and you have 12+ months of runway.',
  hire_rep: 'Good when LTV : CAC is above 3 and you can afford 2 months before the rep pays off.',
  hire_marketer: 'Good when you already spend on ads. It makes every ad dollar go further.',
  boost_ads: 'Good when a customer is worth well over 3x what it costs to win one. Bad when runway is short.',
  cut_ads: 'Good when runway is under 9 months or ads cost more than customers are worth.',
  raise_price: 'Good early, when the price is still low. Expect a short churn spike.',
  cut_price: 'Good when growth has stalled after price rises. It trades revenue per customer for volume.',
  annual_plans: 'Good when cash is tight. Customers pay a year up front, so cash comes in now.',
  ship_feature: 'Good when quality is falling behind the market. Pays off after 2 months.',
  cs_push: 'Good when churn is high. Keeping a customer is cheaper than winning a new one.',
  enterprise: 'A 40% bet on one big customer. Good once MRR passes $10k and you can wait 3 months.',
  partnership: 'Good almost any time you can afford it. Free customers every month, forever.',
  cut_salaries: 'Only when runway is under 6 months. Morale drops every month it lasts.',
  layoff: 'Only when runway is short and a hire has not paid off. Morale takes a big hit.',
  venture_debt: 'Good to stretch runway to the next round. It has to be paid back, with interest.',
  pitch: 'Good when MRR and growth clear the bar. Raise with 6+ months of runway so you are not desperate.',
  pivot: 'A last big swing when growth has stalled or the product is far behind the market. Once per game.',
  restore_salaries: 'Good before your co-founder runs out of patience, or once you have raised money.',
};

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
  { sprite: COIN, title: 'Raising money costs you', text: 'Pitch investors when your numbers look good. A round takes 2 months, then you name your price. Ask too much and they walk. Every round shrinks your slice, and some term sheets are traps.' },
  { sprite: ICONS.briefcase, title: 'Investors get a say', text: 'After you raise, your board sets an MRR target every 6 months and votes on big moves. Miss two targets and you are fired. From month 24, buyers may offer to buy you. Your score is what you walk away with.' },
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
