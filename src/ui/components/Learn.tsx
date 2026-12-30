import { useState } from 'react';
import { advise, type GameState, type Turn } from '../../engine';
import { FLAME, FOUNDER, ICONS } from '../pixel/sprites';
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

/** When each move tends to be a good idea, in plain words. Easy mode shows these on every card. */
export const MOVE_HINTS: Record<string, string> = {
  hire_engineer: 'Makes the product better, so fewer customers leave. Good when you have a year or more of cash.',
  hire_rep: 'Brings in more customers every month after a 2-month start. Good when you have 12+ months of cash.',
  hire_marketer: 'Makes your ads cheaper. Only useful if you already buy ads.',
  boost_ads: 'Buys more customers, but each one costs more the more you spend. Skip it when cash is short.',
  cut_ads: 'Saves money fast. Good when you have under 9 months of cash left.',
  raise_price: 'More money from every customer. A few will leave for 2 months. Good early on.',
  cut_price: 'More new customers, less money from each. Good when growth has stalled.',
  annual_plans: 'Some customers pay a whole year up front, so cash comes in now. Good when cash is tight.',
  ship_feature: 'A big product boost in 2 months. Good when the product is falling behind.',
  cs_push: 'Fewer customers cancel for 6 months. Keeping a customer is cheaper than finding a new one.',
  enterprise: 'A 40% chance of landing one huge customer in 3 months. Try it once you earn $10k+ a month.',
  partnership: 'Free extra customers every month, forever. Good almost any time you can afford it.',
  cut_salaries: 'The founders stop paying themselves. Saves money, but the team gets unhappy. Only when cash is very short.',
  layoff: 'Lets the newest hire go. Saves money, but the team takes it badly. Only when cash is short.',
  venture_debt: 'A $150k loan you pay back over 2 years, with interest. Good to reach your next investor round.',
  pitch: 'Ask investors for money. Do it when growth looks good and you still have 6+ months of cash.',
  pivot: 'Start over in a new market. You lose customers but grow faster after. Once per game.',
  restore_salaries: 'The founders get paid again. Do it before your co-founder runs out of patience.',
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

export const briefedKey = 'burnrate:briefed';
export const wasBriefed = () => {
  try {
    return localStorage.getItem(briefedKey) === '1';
  } catch {
    return true;
  }
};
export const markBriefed = () => {
  try {
    localStorage.setItem(briefedKey, '1');
  } catch {
    /* private mode */
  }
};

const STEPS = [
  { sprite: FOUNDER[0], title: 'Run a startup', text: 'You run a small company for 36 months. Your one job: do not let the cash hit zero. The more the company is worth at the end, the more you take home.' },
  { sprite: ICONS.hire, title: 'Pick 2 cards a month', text: 'Each month you get 4 cards, like hiring or buying ads. Pick up to 2, then end the month. Every card shows what it does to your cash before you choose.' },
  { sprite: FLAME[0], title: 'Watch the fuse', text: 'The big number at the top is how many months of cash you have left. Green is safe, yellow means careful, red means act now. The advisor gives you one tip a month.' },
  { sprite: ICONS.coin, title: 'Music and your account', text: 'Press \u266B in the top bar for music and \u266A for sound effects. Sign in to keep your history and unlocks on any device. You can play without an account.' },
  { sprite: ICONS.rocket, title: 'Pick your look', text: 'There are 3 themes: Pixel, Futuristic and Terminal. Switch any time from the menu at the top. Stuck on a word? "Understand the game" explains it in plain English.' },
];

export function Briefing({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <Modal title={step.title} kicker={`How to play \u00B7 ${i + 1} of ${STEPS.length}`} label="How to play">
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
          <Button onClick={() => (last ? onDone() : setI(i + 1))} testId="briefing-next">{last ? "Let's go" : 'Next'}</Button>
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
