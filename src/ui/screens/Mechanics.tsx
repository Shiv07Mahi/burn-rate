import type { ReactNode } from 'react';
import {
  CHALLENGES, ERAS, ERA_IDS, LEVELS, MODES, MODE_IDS, MOVES, PARAMS, PERSONA_LABEL, SECTORS, SECTOR_IDS, TRAITS, TRAIT_IDS, TRAIT_LABEL, type MoveId,
} from '../../engine';
import { MOVE_HINTS } from '../components/Learn';
import { Eyebrow, Frame } from '../components/ui';
import { usd } from '../format';
import { OFFICE_SKINS, OUTFITS } from '../pixel/cosmetics';
import { THEMES, THEME_INFO } from '../progress';

const P = PARAMS;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Frame title={title}>
      <div id={id} className="grid gap-3 text-sm leading-relaxed">{children}</div>
    </Frame>
  );
}

/** The one-line "so what" under each section. */
function Tip({ children }: { children: ReactNode }) {
  return <p className="border-l-2 border-cyan pl-3 text-cyan"><b>What it means for you:</b> {children}</p>;
}

const CARD_GROUPS: Array<{ name: string; ids: MoveId[] }> = [
  { name: 'Get more customers', ids: ['hire_rep', 'partnership', 'boost_ads', 'hire_marketer', 'cut_price', 'enterprise'] },
  { name: 'Make the product better', ids: ['hire_engineer', 'ship_feature', 'cs_push'] },
  { name: 'Bring in or save cash', ids: ['raise_price', 'annual_plans', 'cut_ads', 'pitch', 'venture_debt'] },
  { name: 'Emergency moves', ids: ['cut_salaries', 'restore_salaries', 'layoff', 'pivot'] },
];

const TOC: Array<[string, string]> = [
  ['short', 'The short version'], ['month', 'A month'], ['cards', 'The cards'], ['events', 'Surprises'], ['team', 'Your team'],
  ['growth', 'Keep growing'], ['money', 'Investors'], ['end', 'How it ends'], ['modes', 'Modes'], ['campaign', 'Campaign'], ['days', "Today's company"],
  ['extras', 'Extras'], ['settings', 'Themes, sound, account'],
];

export function MechanicsScreen() {
  return (
    <div className="grid gap-5">
      <div>
        <Eyebrow>How everything works, in plain words</Eyebrow>
        <h1 className="display text-4xl">Mechanics</h1>
        <p className="mt-2 max-w-3xl text-dim">You do not need to know finance to play. If a word is new, <a className="text-cyan underline" href="#/guide">Understand the game</a> explains it.</p>
      </div>
      <nav aria-label="Sections" className="flex flex-wrap gap-2">
        {TOC.map(([id, name]) => (
          <a key={id} href={`#/mechanics`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}
            className="pix bg-panel2 px-2 py-1 text-[10px] uppercase text-dim hover:text-accent">{name}</a>
        ))}
      </nav>

      <Section id="short" title="The short version">
        <ol className="grid list-decimal gap-1 pl-5">
          <li>You run a small company for 36 months, one month per turn.</li>
          <li>Each month you play up to 2 of 4 cards, then end the month.</li>
          <li>If your cash hits zero, the game is over.</li>
          <li>Get more customers so the company earns more each month.</li>
          <li>Investors can give you cash, but they take part of the company.</li>
          <li>At the end you take home your share of what the company is worth. That is your score.</li>
        </ol>
      </Section>

      <Section id="month" title="A month">
        <p>Look at the 4 cards, pick up to 2, and press End month. Sometimes a surprise pops up first and asks you to choose A or B. Then a short report shows what changed.</p>
        <p>Every card shows, before you pick it, how many months of cash you will have left afterwards.</p>
        <Tip>The big number at the top is months of cash left. Green is fine, yellow (under 12) means be careful, red (under 6) means act now.</Tip>
      </Section>

      <Section id="cards" title="The cards">
        {CARD_GROUPS.map((g) => (
          <div key={g.name}>
            <div className="pix mb-2 text-[11px] uppercase text-accent">{g.name}</div>
            <div className="grid gap-2 md:grid-cols-2">
              {g.ids.map((id) => (
                <div key={id} className="bg-panel2 p-3">
                  <div className="display text-lg">{MOVES[id].name}</div>
                  <div className="pix text-[10px] uppercase text-dim">{MOVES[id].cost}</div>
                  <p className="mt-1">{MOVE_HINTS[id]}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
        <Tip>New people cost money from day one but only help after about 2 months, so do not hire too many at once.</Tip>
      </Section>

      <Section id="events" title="Surprises">
        <p>Many months something happens: a big server bill, a viral post, an engineer who wants to quit. Some just happen. Others give you two choices.</p>
        <p>Some choices come back later. Let an engineer go and they may start a rival company. Give one group of customers a discount and others will want it too.</p>
        <Tip>Read both choices. The cheap one now can cost you more later.</Tip>
      </Section>

      <Section id="team" title="Your team">
        <p>Engineers make the product better. Sales reps bring customers. Marketers make ads cheaper. Every hire has a personality:</p>
        <ul className="grid gap-1">{(Object.keys(TRAIT_LABEL) as Array<keyof typeof TRAIT_LABEL>).map((t) => <li key={t}><b>{TRAIT_LABEL[t].name}:</b> {TRAIT_LABEL[t].text}</li>)}</ul>
        <p>The team has a mood, from 0 to 100. Hiring, raising money and shipping make people happier. Layoffs and unpaid founders make them unhappy. Under {P.morale.lowThreshold} the product slips, and under {P.morale.quitThreshold} people quit.</p>
        <p>The founders can stop paying themselves to save {usd(10_000)} a month. They then live on {usd(P.founders.savings)} of savings, and after {P.founders.cofounderLeavesAfter} months without pay your co-founder leaves.</p>
        <Tip>Keep the mood above {P.morale.lowThreshold}, and only cut founder pay in an emergency.</Tip>
      </Section>

      <Section id="growth" title="Keep growing">
        <p>From month {P.stagnation.fromMonth}, every {P.stagnation.every} months, the game checks how much more you earn each month than {P.stagnation.every} months ago. If it grew less than {Math.round((P.stagnation.minGrowth - 1) * 100)}%, good people leave and the product gets worse.</p>
        <p>The market also expects a better product every month. If you stop improving it, more customers cancel.</p>
        <p>Once per game, from month {P.pivot.fromMonth}, a Pivot card may appear: you change markets, lose {100 - Math.round(P.pivot.keepCustomers * 100)}% of customers, and grow faster after.</p>
        <Tip>Playing it safe keeps you alive but poor. You need steady growth to win big.</Tip>
      </Section>

      <Section id="money" title="Investors">
        <p>Play Pitch investors when the company is growing well. Two months later, investors decide. If they like your numbers, you name a price for the company with a slider. Ask too much and they walk away. Ask too little and you give away more than you needed to.</p>
        <p>Investors have personalities and remember you:</p>
        <ul className="grid gap-1">{(Object.keys(PERSONA_LABEL) as Array<keyof typeof PERSONA_LABEL>).map((x) => <li key={x}><b>{PERSONA_LABEL[x].name}:</b> {PERSONA_LABEL[x].text}</li>)}</ul>
        <p>Then you pick a deal. The clean deal is usually the safest. The one with the biggest price can hide terms that pay investors first when the company is sold.</p>
        <p>After you raise, your lead investor sits on your board. Every {P.board.meetingEvery} months they want the company earning {Math.round((P.board.targetGrowth - 1) * 100)}% more each month. Miss that {P.board.strikesToFire} times and you are fired, though you keep your shares.</p>
        <Tip>Raise when things go well and you still have 6 or more months of cash. Investors pay less when you are desperate.</Tip>
      </Section>

      <Section id="end" title="How it ends">
        <ul className="grid gap-1">
          <li><b>Out of cash:</b> the company dies and you take home nothing.</li>
          <li><b>Sold:</b> from month {P.exits.fromMonth}, buyers may offer to buy the company. Say yes and the game ends there.</li>
          <li><b>Month 36:</b> you survive, and your share of the company's value is your score.</li>
          <li><b>Going public:</b> reach {usd(P.scoring.ipoArr)} of yearly revenue by month 36 and the company is worth more.</li>
          <li><b>Fired:</b> the board sells the company cheap. You keep your shares.</li>
        </ul>
        <Tip>Your score is what you take home after debts and investors are paid. The end screen shows exactly how it was split.</Tip>
      </Section>

      <Section id="modes" title="Modes">
        {MODE_IDS.map((m) => <p key={m}><b>{MODES[m].name} · {MODES[m].title}.</b> {MODES[m].blurb}</p>)}
        <Tip>Start on Easy. Hard unlocks after a Medium game that pays you $1M or more, or once you clear campaign level 5. Nightmare unlocks after $1M on Hard, or campaign level 7.</Tip>
      </Section>

      <Section id="campaign" title="Campaign">
        <p>Ten levels, each with a fixed difficulty, market and length, one goal and two harder targets. Meet the goal for one star and each target for another. Clearing a level opens the next. Every try is a new company, so you learn the idea, not the answer.</p>
        <ol className="grid gap-1">
          {LEVELS.map((l) => <li key={l.id}><b>{l.n}. {l.name}</b> <span className="text-dim">({MODES[l.config.mode].name}, {l.months} months):</span> {l.goal.text}. {l.stars.map((x) => x.text).join(' · ')}.</li>)}
        </ol>
        <Tip>Campaign runs count for stars, not for your best daily scores.</Tip>
      </Section>

      <Section id="days" title="Today's company">
        <p>Everyone gets the same company each day, with the same luck. Each day has a kind of business, a market and a quirk.</p>
        <ul className="grid gap-1">{SECTOR_IDS.map((x) => <li key={x}><b>{SECTORS[x].name}:</b> {SECTORS[x].blurb}</li>)}</ul>
        <ul className="grid gap-1">{ERA_IDS.map((e) => <li key={e}><b>{ERAS[e].name}:</b> {ERAS[e].blurb}</li>)}</ul>
        <p className="text-dim">The markets are made-up scenarios inspired by real periods, not historical data.</p>
        <ul className="grid gap-1">{TRAIT_IDS.map((t) => <li key={t}><b>{TRAITS[t].name}:</b> {TRAITS[t].blurb}</li>)}</ul>
      </Section>

      <Section id="extras" title="Extras">
        <p><b>Weekly crisis:</b> a set puzzle each week, on Medium. Your best result is kept.</p>
        <ul className="grid gap-1 pl-4">{CHALLENGES.map((c) => <li key={c.id}><b>{c.name}:</b> {c.brief}</li>)}</ul>
        <p><b>Rival:</b> practice games can add a computer company that chases the same customers. The better product wins more of them.</p>
        <p><b>The expert:</b> a computer player that plans 6 months ahead. The end screen shows what it made on your company with the same luck, and you can watch it play today's company.</p>
        <p><b>Challenge a friend:</b> the end screen makes a link that gives them your exact company and your score to beat, plus a picture to share.</p>
        <p><b>History:</b> your runs are kept for 30 days in your browser. Compare days, keep a daily streak, and race the dashed line of your best run.</p>
        <p><b>Looks:</b> badges unlock office styles and founder outfits. They change nothing in the game.</p>
        <ul className="grid gap-1 pl-4">{OFFICE_SKINS.map((s) => <li key={s.id}>{s.name}: {s.badges} badges</li>)}{OUTFITS.map((o) => <li key={o.id}>{o.name}: {o.badges} badges</li>)}</ul>
      </Section>

      <Section id="settings" title="Themes, sound and your account">
        <ul className="grid gap-1">{THEMES.map((t) => <li key={t}><b>{THEME_INFO[t].name}:</b> {THEME_INFO[t].blurb}</li>)}</ul>
        <p>Switch themes from the menu at the top. Press ♫ for music, an original chiptune called "Runway", and ♪ for sound effects. Both start off.</p>
        <p>An account is optional. A username and password keep your history and unlocks on any device. You get a recovery code once, when you sign up. Keep it, because it is the only way to reset your password.</p>
      </Section>
    </div>
  );
}
