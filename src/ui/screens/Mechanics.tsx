import type { ReactNode } from 'react';
import {
  CHALLENGES, ERAS, ERA_IDS, MODES, MODE_IDS, MOVES, MOVE_IDS, PARAMS, PERSONA_LABEL, SECTORS, SECTOR_IDS, TRAITS, TRAIT_IDS, TRAIT_LABEL, EVENTS,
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

function Responds({ children }: { children: ReactNode }) {
  return <p className="border-l-2 border-cyan pl-3 text-cyan"><b>How the game responds:</b> {children}</p>;
}

const TOC: Array<[string, string]> = [
  ['loop', 'The month'], ['moves', 'Moves'], ['events', 'Events and dilemmas'], ['modes', 'Modes'], ['eras', 'Market eras'], ['sectors', 'Sectors'],
  ['traits', 'Company quirks'], ['team', 'Your team'], ['founders', 'Founder pay and savings'], ['stagnation', 'Stagnation'], ['money', 'Raising money'],
  ['board', 'The board'], ['exits', 'Exits and the IPO'], ['pivot', 'The pivot'], ['rival', 'The rival'], ['weekly', 'Weekly crises'], ['expert', 'The expert and par'],
  ['sharing', 'Sharing and challenges'], ['history', 'History and streaks'], ['looks', 'Looks'], ['themes', 'Themes and sound'], ['accounts', 'Accounts'],
];

export function MechanicsScreen() {
  return (
    <div className="grid gap-5">
      <div>
        <Eyebrow>Every rule in the game, and what it does to your company</Eyebrow>
        <h1 className="display text-4xl">Mechanics</h1>
        <p className="mt-2 max-w-3xl text-dim">New to startup finance? Start with <a className="text-cyan underline" href="#/guide">Understand the game</a>. This page is the full rulebook.</p>
      </div>
      <nav aria-label="Sections" className="flex flex-wrap gap-2">
        {TOC.map(([id, name]) => (
          <a key={id} href={`#/mechanics`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}
            className="pix bg-panel2 px-2 py-1 text-[10px] uppercase text-dim hover:text-accent">{name}</a>
        ))}
      </nav>

      <Section id="loop" title="The month">
        <p>You play 36 months. Each month you see 4 move cards and play up to 2, deal with at most one event, and end the month. Then the engine works out cash, customers, churn, quality and morale, in that order.</p>
        <p>Every card shows what it will do to your burn, signups and runway before you commit, so you can try combinations safely.</p>
        <Responds>The fuse at the top is your runway: cash divided by monthly burn. Yellow under 12 months, red under 6. At zero cash the game ends.</Responds>
      </Section>

      <Section id="moves" title={`Moves · ${MOVE_IDS.length}`}>
        <div className="grid gap-3 md:grid-cols-2">
          {MOVE_IDS.map((id) => (
            <div key={id} className="bg-panel2 p-3">
              <div className="display text-lg">{MOVES[id].name}</div>
              <div className="pix text-[10px] uppercase text-dim">{MOVES[id].cost}</div>
              <p className="mt-1">{MOVES[id].effect}.</p>
              <p className="mt-1 text-xs text-cyan">{MOVE_HINTS[id] ?? ''}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="events" title={`Events and dilemmas · ${EVENTS.length}`}>
        <p>Each month there is a chance of one event. Some just happen to you, like a cloud bill or a viral week. Others are dilemmas with two choices, like a customer group demanding a discount or Big Tech trying to hire your best engineer.</p>
        <p>Some choices come back later. Lay off an engineer and they may launch a rival 6 months on. Refuse a discount and those customers may return. Give one and everyone wants it.</p>
        <Responds>A consequence event is much more likely than a normal one once its cause has happened, so your choices shape the story of the run.</Responds>
      </Section>

      <Section id="modes" title="Modes">
        {MODE_IDS.map((m) => <p key={m}><b>{MODES[m].name} · {MODES[m].title}.</b> {MODES[m].blurb}</p>)}
        <Responds>Hard unlocks once you finish a Medium game with a payout of $1M or more. On Hard, every round also needs a burn multiple of {MODES.hard.maxBurnMultiple} or less, investors pay 20% less, and a shock with no warning hits about {Math.round(MODES.hard.shockChance * 100)}% of months.</Responds>
      </Section>

      <Section id="eras" title="Market eras">
        <p>Each day's market is one of four. They are made-up scenarios inspired by real periods, not historical data.</p>
        <ul className="grid gap-1">{ERA_IDS.map((e) => <li key={e}><b>{ERAS[e].name}:</b> {ERAS[e].blurb} Ads x{ERAS[e].cacMult}, churn x{ERAS[e].churnMult}, valuations x{ERAS[e].valuationMult}, debt at {Math.round(ERAS[e].debtRate * 100)}%.</li>)}</ul>
      </Section>

      <Section id="sectors" title="Sectors">
        <ul className="grid gap-1">{SECTOR_IDS.map((x) => <li key={x}><b>{SECTORS[x].name}:</b> {SECTORS[x].blurb} Gross margin {Math.round(SECTORS[x].grossMargin * 100)}%, valuations x{SECTORS[x].valuationMult}.</li>)}</ul>
        <Responds>Daily runs rotate sectors, mostly B2B software. Practice lets you pick.</Responds>
      </Section>

      <Section id="traits" title="Company quirks">
        <ul className="grid gap-1">{TRAIT_IDS.map((t) => <li key={t}><b>{TRAITS[t].name}:</b> {TRAITS[t].blurb}</li>)}</ul>
      </Section>

      <Section id="team" title="Your team">
        <p>Every hire has a name and a trait. Engineers raise product quality, sales reps bring customers, marketers make ads cheaper. A new hire needs 2 months to ramp up before they produce.</p>
        <ul className="grid gap-1">{(Object.keys(TRAIT_LABEL) as Array<keyof typeof TRAIT_LABEL>).map((t) => <li key={t}><b>{TRAIT_LABEL[t].name}</b> ({Math.round(P.hireTraits[t].chance * 100)}% of hires): {TRAIT_LABEL[t].text}</li>)}</ul>
        <Responds>Team morale drifts toward {P.morale.rest}. Hires, raises and shipping lift it; layoffs, failed rounds and unpaid founders drop it. Under {P.morale.lowThreshold} quality slips, under {P.morale.quitThreshold} people quit.</Responds>
      </Section>

      <Section id="founders" title="Founder pay and savings">
        <p>Cutting founder salaries saves $10k a month, but you live off your own savings: {usd(P.founders.savings)} to start, {usd(P.founders.livingCost)} a month per founder.</p>
        <Responds>After {P.founders.cofounderLeavesAfter} unpaid months your co-founder walks out (quality -8, morale -15). When savings hit zero, salaries come back on their own. "Pay the founders again" restores them any time.</Responds>
      </Section>

      <Section id="stagnation" title="Stagnation">
        <p>From month {P.stagnation.fromMonth}, every {P.stagnation.every} months the engine checks your growth. If MRR grew less than {Math.round((P.stagnation.minGrowth - 1) * 100)}% in that time, good people leave a company that is not going anywhere.</p>
        <Responds>Morale {P.stagnation.morale}, quality {P.stagnation.quality}, and your board loses 15 confidence. Playing it safe keeps you alive, but not for free.</Responds>
      </Section>

      <Section id="money" title="Raising money">
        <p>Pitching opens a round. Two months later the VCs decide. Each looks at your MRR, 3-month growth, burn multiple and gross margin. If you clear the bar, interested VCs come to a <b>valuation duel</b>: you name your price as a multiple of yearly revenue. Each VC has a hidden top price; ask above it and they walk.</p>
        <ul className="grid gap-1">{(Object.keys(PERSONA_LABEL) as Array<keyof typeof PERSONA_LABEL>).map((x) => <li key={x}><b>{PERSONA_LABEL[x].name}:</b> {PERSONA_LABEL[x].text}</li>)}</ul>
        <p>VCs remember you. Signing with one makes them warmer next time; walking away or overreaching makes them colder.</p>
        <p>Then you pick a term sheet: clean, big headline (with a 2x participating preference) or small and fast. Most make you top up the option pool first, which comes out of your share.</p>
        <Responds>A failed round means a {P.fundraise.cooldownMonths}-month wait and a price penalty next time. Raising lifts morale and puts an investor on your board.</Responds>
      </Section>

      <Section id="board" title="The board">
        <p>After you raise, your lead investor joins your board and wants MRR up {Math.round((P.board.targetGrowth - 1) * 100)}% by each meeting, every {P.board.meetingEvery} months.</p>
        <Responds>Hit the target: confidence +{P.board.hitTarget}. Miss it: a strike and confidence {P.board.missTarget}. {P.board.strikesToFire} strikes and you are fired; the company is sold at {P.scoring.firedMultiple}x ARR and you keep your shares. Big moves (venture debt, price cuts, layoffs, enterprise deals) need a board vote: the chance it passes is their confidence.</Responds>
      </Section>

      <Section id="exits" title="Exits and the IPO">
        <p>From month {P.exits.fromMonth}, every {P.exits.every} months, a buyer may offer {P.exits.multipleMin}x to {P.exits.multipleMax}x your yearly revenue if MRR is at least {usd(P.exits.minMrr)}. Selling ends the game.</p>
        <p>Reach month 36 with yearly revenue of {usd(P.scoring.ipoArr)} or more and you go public: valued at a Series A price x{P.scoring.ipoMultiple}.</p>
        <Responds>Your payout is what is left for you after debt and every investor's preference, worked out by the exit waterfall on the end screen.</Responds>
      </Section>

      <Section id="pivot" title="The pivot">
        <p>Once per game, from month {P.pivot.fromMonth}, a Pivot card can appear. It costs {usd(P.pivot.cost)} and you keep only {Math.round(P.pivot.keepCustomers * 100)}% of customers, but the product jumps ahead of the market, organic growth rises and churn falls for good.</p>
      </Section>

      <Section id="rival" title="The rival">
        <p>Practice runs can add a computer rival on its own seed. On Hard it plays like the expert. Every month the better product wins more of the new signups: your share multiplies your new customers between x{P.rival.minMult} and x{P.rival.maxMult}. If the rival dies, you get x{P.rival.deadMult}.</p>
      </Section>

      <Section id="weekly" title="Weekly crises">
        <p>A new crisis each week, on Medium. Everyone gets the same one. Your best result for each is kept in your history.</p>
        <ul className="grid gap-1">{CHALLENGES.map((c) => <li key={c.id}><b>{c.name}:</b> {c.brief}</li>)}</ul>
      </Section>

      <Section id="expert" title="The expert and par">
        <p>The expert bot looks 6 months ahead for every possible pair of moves and picks the best. It sets today's par: on the end screen you see what it made on your exact company, with the same luck. You can watch it play today's company move by move.</p>
      </Section>

      <Section id="sharing" title="Sharing and challenges">
        <p>The end screen draws a result card you can download or share, and makes a challenge link. Anyone who opens it plays the same company with the same luck, with your score to beat.</p>
      </Section>

      <Section id="history" title="History and streaks">
        <p>Every finished run is kept for 30 days: compare yesterday with today, see your best payout day by day, and replay any company. A daily streak counts the days in a row with a finished daily run. Your ghost, a dashed line on the end screen chart, is your best earlier run.</p>
      </Section>

      <Section id="looks" title="Looks">
        <p>Badges unlock office styles and founder outfits. Cosmetic only.</p>
        <ul className="grid gap-1">{OFFICE_SKINS.map((s) => <li key={s.id}><b>{s.name}:</b> {s.badges} badges</li>)}{OUTFITS.map((o) => <li key={o.id}><b>{o.name}:</b> {o.badges} badges</li>)}</ul>
      </Section>

      <Section id="themes" title="Themes and sound">
        <ul className="grid gap-1">{THEMES.map((t) => <li key={t}><b>{THEME_INFO[t].name}:</b> {THEME_INFO[t].blurb}</li>)}</ul>
        <p>Music is "Runway", an original chiptune made in code; each theme plays it with its own instruments. Sound effects are separate. Both are off until you turn them on.</p>
      </Section>

      <Section id="accounts" title="Accounts">
        <p>Optional. A username and password keep your history, unlocks, badges, looks and settings across devices. You get a one-time recovery code at sign-up: it is the only way to reset your password, because no email is stored.</p>
      </Section>
    </div>
  );
}
