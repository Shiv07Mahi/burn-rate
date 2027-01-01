# Burn Rate

A browser game where you run a startup for 36 months and try not to run out of cash.

You start with about 16 to 20 months of runway. Every month you pick up to 2 of 4 moves, deal with an event or a dilemma, and decide when to raise money and on what terms. When VCs want in, you name your own valuation. After you raise, your board sets targets and can fire you. From month 24, buyers may offer to buy the company, and a big enough company goes public at month 36. Your score is what you walk away with after the exit waterfall. Everyone gets the same company, market and luck each day.

**Four difficulties.** Easy (Garage): $700k, a calm first 6 months and an advisor note on every move. Medium (Seed): the standard game. Hard (Funding winter): $400k, investors who want a burn multiple of 2 or less, and shocks with no warning. Nightmare (Down round): $350k, a shock one month in five, 10% more churn, and investors who want a burn multiple of 1.5 or less. Hard unlocks after a Medium game that pays you $1M or more, or campaign level 5. Nightmare unlocks after $1M on Hard, or campaign level 7.

**A 10-level campaign.** Four chapters, from the garage to the exit. Each level fixes the difficulty, market and length (12 to 36 months), teaches one idea, and sets a goal plus two harder targets: keep the lights on for a year, get to 100 customers, reach $20k MRR, survive losing your biggest customer, raise a Seed without giving the company away, out-earn a copycat, live through a funding winter, reach profit, take $1M home, and finally a Nightmare-mode crash. Meet the goal for one star and each target for another; clearing a level opens the next. Every try is a fresh company. Stars sync to your account like the rest of your progress.

**Every company plays differently.** Each day picks a sector (B2B software, consumer app, fintech or hardware), a market era (normal, a 2021-style boom, 2022-style rate hikes or a 2008-style crash) and a company quirk (one whale customer, a great product with no sales, viral but leaky, an expensive team or a lean start). Eras are made-up scenarios inspired by those periods, not historical data. Practice runs let you pick the sector and era, and add a computer rival that chases the same customers.

**Weekly crises.** One set puzzle a week, like "the Series A fell through, 4 months of cash left". Your best result for each is kept.

**Par, challenges and history.** The end screen shows what the expert bot made on your exact company with the same luck, draws a result card you can share, and makes a challenge link that gives a friend the same company and your score to beat. Every finished run is stored in your browser for 30 days, so you can compare yesterday with today, keep a daily streak, and race a ghost of your own best run. There is no global leaderboard.

The game is the wrapper. The point is the engine underneath: a monthly cash flow model with unit economics, a cap table with dilution and liquidation preferences, an exit waterfall, and a Monte Carlo harness that plays thousands of games.

## Look and feel

Three themes, switchable from the top bar and saved per player. **Pixel** is the default: pixel art drawn by hand as sprite maps and rendered to canvas with no smoothing. The landing page is a night city with a pile of cash on fire. In the game every hire sits at a desk, the servers blink, the cash pile shrinks with your runway and a barrel burns as hot as your net burn. Runway is a burning fuse. **Futuristic** turns the same scenes into neon holograms on a moving grid. **Terminal** is green phosphor on a 1980s trading screen. Badges unlock office styles and founder outfits, cosmetic only.

**Music.** "Runway" is an original chiptune loop written for the game (`src/music/score.ts`) and synthesised live with WebAudio: square lead, pulse arpeggio, triangle bass and noise drums at 132 BPM. Each theme plays it with its own instruments. Nothing is downloaded, so there is no licence to worry about. It only starts after you press the music button. `npx tsx scripts/render-music.ts out.wav 24 pixel` renders the same notes to a WAV file for trailers. Sound effects are separate, optional chiptune blips.

On the first visit, a 5-step tutorial covers how to play, the music, accounts and the themes. **Understand the game** is a plain-English guide for people with no finance background: three numbers to watch, five rules to win, a first game step by step and a short dictionary. **Mechanics** explains every rule in plain words, with its numbers taken from the engine so it cannot drift. Every number in the game has a tooltip with what it means and its formula, and every move card previews its effect on burn, signups and runway before you commit.

## How the engine works

One month is one step of a pure function:

```ts
resolve(state, decision) -> state
```

The same TypeScript engine (`src/engine`, no dependencies) runs in the browser and in the simulation harness, so the survival stats below come from the exact game people play.

**Cash flow.** Each month:

```
MRR       = customers x price + enterprise MRR
COGS      = (1 - gross margin) x MRR
Opex      = payroll + ad spend + fixed costs + one-offs
Net burn  = opex + COGS - MRR
Cash next = cash - net burn - debt service - prepaid revenue + raised + prepaid upfront
Runway    = cash / (net burn + debt service + prepaid revenue)
```

**Customers.** New customers come from ads, sales reps and organic growth, all scaled by product quality. Paid CAC rises with ad spend, so "just spend more" stops working. Churn falls with quality and rises with price. Price effects are lookup tables with straight-line interpolation, never power functions, so every JavaScript engine computes the same last digit.

**Fundraising.** Pitching opens a 2-month round. Three VCs judge growth (G = MRR now / MRR 3 months ago), burn multiple and gross margin, then offer up to three term sheets: clean (1x non-participating), big headline (30% higher price, 2x participating) and small and fast. Investors make you top up the option pool to 10% of post-money before they buy in. On a $1M seed at $3M pre, that takes the founder from 85% to 58.2%, and existing holders were really priced at about $2.74M.

**Valuation duel.** When a round closes, each interested VC has a hidden top price between 0.85x and 1.35x of the fair price. You name your pre-money as a revenue multiple with one slider. VCs whose top price is below your ask walk. Ask too low and you give away more of the company than you needed to. You get one shot per round, or you can take the VCs' own price.

**The board.** Signing a term sheet puts the lead investor on your board. Every 6 months the board wants MRR up 35%. Hitting the target raises their confidence. Missing it is a strike, and two strikes get you fired: the company is sold at 3x ARR and you keep your shares. The board also votes on big moves (venture debt, price cuts, layoffs, enterprise deals). The chance a vote passes is their confidence, shown on the card.

**Exit offers.** From month 24, every 3 months, a buyer may offer 3x to 6x ARR (scaled by the market era) if MRR is at least $15k. Accepting ends the game with that sale.

**Hires with traits.** Every hire has a name and a trait: steady, 10x (double output, wears the team down), closer (ramps fast, sells 60% more, bruises egos), mentor (less output, lifts morale) or slow burn (4 months to ramp, then 40% more).

**Founder pay and savings.** Cutting founder salaries saves $10k a month, but the founders live off $30k of savings. After 6 unpaid months the co-founder walks out. When savings run dry, salaries come back on their own.

**Stagnation.** From month 12, every 6 months, a company whose MRR grew less than 15% loses morale, quality and board confidence. Hiding stops being a strategy.

**Dilemmas and consequences.** 30 events, many of them two-choice dilemmas. Some come back: lay off an engineer and they may launch a rival later; give one customer group a discount and everyone wants it.

**VC personalities.** Each VC is patient, a shark or a hype chaser, which changes how often they say yes and how far they stretch on price. They remember you: signing makes them warmer next round, overreaching or walking away makes them colder.

**Pivot.** Once per game, from month 6: $25k and 40% of customers lost for a better product, faster organic growth and lower churn.

**IPO.** Reach $3M of yearly revenue by month 36 and the company goes public at a premium.

**Exit.** At an acquisition or the end of month 36, the exit pays debt first, then preferences from the newest round to the oldest, then common. Non-participating investors take the larger of their preference or their as-converted share.

**The costliest decision.** At the end, the engine replays your game once for every month and every other pair of moves you were offered, and names the one decision that cost you the most.

**Determinism.** Every random draw comes from a named stream keyed by seed, purpose and month (cyrb128 hash, sfc32 generator). A different move in month 7 never changes your luck in month 8. Game logic uses only `+ - * /`, `floor`, `round`, `min` and `max`. A test fails the build if the engine uses `Math.random`, the clock, power functions or UI code.

## History, par and challenges

There is no global leaderboard. Each finished run is saved in the browser's local storage for 30 days with its seed, mode, outcome and payout. The History page shows yesterday against today, a 30-day trend, a daily streak, weekly crisis bests and a replay button for every run.

**Ranking.** Runs are ranked by payout. Any run that ends with shares worth something (month 36, a sale, an IPO or being fired with shares) beats any run that went broke. Broke runs rank by how long they lasted.

**Par.** The expert bot looks 6 months ahead for every pair of moves on offer and plays the best. The end screen runs it on your company in the browser and shows its payout next to yours. You can also watch it play today's company move by move.

**Challenge links.** The link holds the seed and settings, so your friend plays the same company with the same luck, with your score shown as the target. It is all client-side.

## Accounts (optional)

Players can make an account with a username and password to keep their history, streak, unlocks, badges, looks, theme and music setting across devices. Guests can do everything except that.

- Passwords are hashed with bcrypt (cost 10). Sessions are HS256 tokens signed with `AUTH_SECRET`, valid for 30 days.
- Everything is stored in Upstash Redis: `user:<name>` and `prog:<name>`. No email, no real name. Synced history keeps the summary of each run, not its full move list.
- Sign-up shows a one-time recovery code (stored only as a bcrypt hash). It is the only way to reset a password, and using it issues a new one. Resets are limited to 10 per IP and 5 per account per hour.
- Sign-ups are limited to 5 per IP address per hour, and sign-ins to 20 per IP and 10 per account per 15 minutes.
- Progress merges so it only grows: unlocks and badges are kept, best scores only go up.

## Feedback

Players can report a bug or leave a review from **Feedback** in the menu, or from the footer. Each message is stored in the same Upstash Redis, newest first, capped at 2,000. A message keeps its type, text, optional star rating, optional contact, and the page, mode, month and theme the player was on. There is a hidden field for bots, a limit of 5 messages per person per hour, and 300 per day overall.

To read them, add an environment variable called `FEEDBACK_ADMIN_KEY` in Vercel (16 characters or more), redeploy, then open `/#/inbox` on the site and enter that key. The key is only held in that tab's memory.

## Simulation harness

```bash
npm run sim -- --games 10000 --bot all --mode all
```

Six bots play the daily seeds: random, do nothing, growth at all costs, frugal, balanced and greedy lookahead. The report (`sim/out/report.json`) has survival rates, outcome splits, payouts, how often each stage was raised, how often each move was picked and how each event affects survival.

Latest run, 10,000 seeds per bot per mode (`burnrate-2027-01-01` onwards, each with that day's market era). "Alive" means the bot did not run out of cash: it reached month 36 (including an IPO), sold the company, or was fired with shares left.

**Easy (Garage)**

| Bot | Alive | Reached month 36 | IPO | Sold | Fired | Zombie | Median death month | Median payout | 90th pct payout |
|---|---|---|---|---|---|---|---|---|---|
| Random | 31.7% | 7.6% | 3.2% | 17.8% | 6.3% | 0.0% | 15 | $0k | $4.8M |
| Do nothing | 39.3% | 37.3% | 0.0% | 2.1% | 0.0% | 0.1% | 28 | $0k | $3.4M |
| Growth at all costs | 19.3% | 11.2% | 11.1% | 8.0% | 0.1% | 0.0% | 18 | $0k | $12.6M |
| Frugal | 78.4% | 78.3% | 0.0% | 0.1% | 0.0% | 47.3% | 32 | $192k | $1.1M |
| Balanced | 74.4% | 10.6% | 2.3% | 53.3% | 10.5% | 0.0% | 20 | $1.2M | $7.2M |
| Greedy lookahead | 82.9% | 21.2% | 8.5% | 56.5% | 5.2% | 1.4% | 30 | $2.6M | $18.3M |

**Medium (Seed)**

| Bot | Alive | Reached month 36 | IPO | Sold | Fired | Zombie | Median death month | Median payout | 90th pct payout |
|---|---|---|---|---|---|---|---|---|---|
| Random | 14.7% | 2.7% | 1.1% | 8.4% | 3.6% | 0.0% | 11 | $0k | $1.2M |
| Do nothing | 2.7% | 1.8% | 0.0% | 0.9% | 0.0% | 0.0% | 18 | $0k | $0k |
| Growth at all costs | 6.8% | 2.9% | 2.9% | 3.8% | 0.1% | 0.0% | 7 | $0k | $0k |
| Frugal | 52.4% | 52.3% | 0.0% | 0.1% | 0.0% | 41.2% | 27 | $23k | $406k |
| Balanced | 56.1% | 4.2% | 0.9% | 41.5% | 10.4% | 0.0% | 18 | $0k | $4.7M |
| Greedy lookahead | 67.4% | 11.3% | 4.2% | 53.0% | 3.2% | 0.4% | 25 | $1.2M | $10.8M |

**Hard (Funding winter)**

| Bot | Alive | Reached month 36 | IPO | Sold | Fired | Zombie | Median death month | Median payout | 90th pct payout |
|---|---|---|---|---|---|---|---|---|---|
| Random | 0.2% | 0.0% | 0.0% | 0.1% | 0.0% | 0.0% | 9 | $0k | $0k |
| Do nothing | 0.2% | 0.1% | 0.0% | 0.1% | 0.0% | 0.0% | 14 | $0k | $0k |
| Growth at all costs | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 6 | $0k | $0k |
| Frugal | 21.2% | 21.2% | 0.0% | 0.1% | 0.0% | 16.9% | 25 | $0k | $239k |
| Balanced | 27.5% | 0.5% | 0.0% | 26.2% | 0.8% | 0.0% | 17 | $0k | $1.9M |
| Greedy lookahead | 37.2% | 1.6% | 0.4% | 35.3% | 0.3% | 0.1% | 21 | $0k | $2.5M |

**Nightmare (Down round)**

| Bot | Alive | Reached month 36 | IPO | Sold | Fired | Zombie | Median death month | Median payout | 90th pct payout |
|---|---|---|---|---|---|---|---|---|---|
| Random | 0.1% | 0.0% | 0.0% | 0.1% | 0.0% | 0.0% | 8 | $0k | $0k |
| Do nothing | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 12 | $0k | $0k |
| Growth at all costs | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 6 | $0k | $0k |
| Frugal | 8.1% | 8.1% | 0.0% | 0.0% | 0.0% | 6.5% | 23 | $0k | $0k |
| Balanced | 15.7% | 0.1% | 0.0% | 15.1% | 0.5% | 0.0% | 15 | $0k | $1.2M |
| Greedy lookahead | 25.5% | 0.5% | 0.1% | 24.9% | 0.1% | 0.0% | 19 | $0k | $1.7M |

The headline stat: **of 10,000 random founders on Medium, 14.7% avoided going broke.** The median one ran out of cash in month 11.

On Medium the greedy lookahead bot survives 67.4% and the balanced bot 56.1%. Frugal play survives 52.4%, but 41.2% of games end as a zombie, with a median payout of $23k. On Easy, doing nothing survives 39.3% of games. On Hard the greedy bot survives 37.2%. On Nightmare it survives 25.5%, and the balanced bot 15.7%.

### Campaign balance

```bash
npm run sim:levels -- --games 2000
```

Every level is played 2,000 times per bot on fresh companies (`level-<id>-sim0` onwards). The order follows these numbers: each level should be clearable by a careful player, and the third star should take real skill.

| Level | Bot | Cleared | 2+ stars | 3 stars |
|---|---|---|---|---|
| 1. Garage days | Random | 85.6% | 80.8% | 65.5% |
| 1. Garage days | Balanced | 100.0% | 99.0% | 83.5% |
| 1. Garage days | Greedy lookahead | 100.0% | 100.0% | 96.8% |
| 2. First hundred | Random | 53.8% | 40.3% | 28.4% |
| 2. First hundred | Balanced | 51.9% | 16.9% | 4.2% |
| 2. First hundred | Greedy lookahead | 82.5% | 58.5% | 36.3% |
| 3. Price it right | Random | 19.1% | 17.5% | 12.0% |
| 3. Price it right | Balanced | 64.3% | 39.3% | 16.7% |
| 3. Price it right | Greedy lookahead | 84.4% | 68.1% | 45.1% |
| 4. The whale leaves | Random | 3.5% | 3.5% | 3.5% |
| 4. The whale leaves | Balanced | 32.5% | 26.4% | 19.2% |
| 4. The whale leaves | Greedy lookahead | 94.3% | 83.4% | 59.0% |
| 5. Raise the seed | Random | 30.1% | 19.9% | 9.8% |
| 5. Raise the seed | Balanced | 54.6% | 17.2% | 12.8% |
| 5. Raise the seed | Greedy lookahead | 74.8% | 19.4% | 14.5% |
| 6. Copycat | Random | 26.9% | 25.0% | 3.5% |
| 6. Copycat | Balanced | 69.0% | 59.6% | 9.4% |
| 6. Copycat | Greedy lookahead | 88.6% | 81.8% | 11.0% |
| 7. Funding winter | Random | 0.1% | 0.1% | 0.1% |
| 7. Funding winter | Balanced | 51.0% | 24.8% | 5.8% |
| 7. Funding winter | Greedy lookahead | 76.5% | 37.4% | 15.9% |
| 8. Default alive | Random | 3.0% | 1.2% | 0.0% |
| 8. Default alive | Balanced | 23.9% | 9.0% | 6.7% |
| 8. Default alive | Greedy lookahead | 35.9% | 21.0% | 14.0% |
| 9. The exit | Random | 8.5% | 4.2% | 1.8% |
| 9. The exit | Balanced | 38.2% | 11.5% | 2.6% |
| 9. The exit | Greedy lookahead | 64.6% | 40.2% | 22.1% |
| 10. The crash | Random | 0.1% | 0.1% | 0.0% |
| 10. The crash | Balanced | 37.1% | 7.9% | 0.9% |
| 10. The crash | Greedy lookahead | 34.9% | 8.4% | 2.1% |


## Run it locally

```bash
npm install
npm run dev          # the game (accounts need the API)
npm test             # engine, property, API and UI tests
npm run sim          # the Monte Carlo harness
npm run test:e2e     # Playwright, needs a local browser: npx playwright install chromium
```

The account API runs as Vercel serverless functions in `api/`. To try it locally, run `vercel dev` with the Upstash variables from `.env.example`.

## Deploy on Vercel

1. Import this repository in Vercel. The framework is detected as Vite.
2. In the project, open Storage (or the Marketplace) and add **Upstash for Redis**, connected to this project. It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. For accounts, open Settings > Environment Variables and add `AUTH_SECRET`: any random string of 32 or more characters. Keep it secret. Without it, accounts are switched off and everything else still works.
4. Redeploy. Accounts work once the Redis variables and `AUTH_SECRET` exist.
5. Optional: Vercel puts a login in front of preview links by default. To share those links, switch off Settings > Deployment Protection > Vercel Authentication. The main domain is always public.

Everything runs on Vercel's and Upstash's free tiers. There is no paid service in the stack.

## Project layout

```
src/engine/   params.ts config.ts state.ts rng.ts company.ts economics.ts moves.ts events.ts
              fundraise.ts captable.ts waterfall.ts score.ts game.ts rival.ts expert.ts
              replay.ts preview.ts share.ts advisor.ts achievements.ts levels.ts level-ids.ts
src/music/    score.ts (the chiptune, shared by the browser synth and the WAV renderer)
src/ui/       screens (home, campaign, play, pitch, end, history, expert, mechanics, guide, engine, about),
              pixel sprites, scenes and cosmetics, components, sound, storage, progress sync
api/          auth.ts progress.ts (Vercel functions)
server/       account and progress logic, Upstash adapter
scripts/      render-music.ts
sim/          bots.ts run.ts levels.ts
tests/        unit, property, golden-game, API and UI tests
e2e/          Playwright game test
```

Every tunable number lives in `src/engine/params.ts`.

## Differences from the spec

The game follows the "Burn Rate: game spec" document. These changes came out of building and balancing it:

- Balance: organic base growth 3 → 2 customers a month, base CAC $1,200 → $1,400, event chance 35% → 45%, Seed gate MRR $10k → $15k and G 1.2 → 1.25, lower VC interest. With these, the do-nothing default company dies in month 24 instead of 29. Month 1 numbers are unchanged: $5,000 MRR, $27,250 net burn, 18.3 months runway.
- Price now also changes how many leads convert (a lookup table). A 20% price cut gives x 1.3 new customers. Without this, raising prices was free money and every bot spammed it.
- Integration partnership costs $20k for +1.2 organic customers a month (was $8k for +2). Customer success cuts churn by 15% (was 20%). Both were picked almost every time they were offered.
- A 20% price rise adds 3 points of churn for 2 months (was 1).
- The end-of-game valuation uses 3-month averages of MRR, so a price rise in month 36 cannot pump the score before its churn lands.
- Team morale (new): unpaid founders, layoffs and failed rounds lower it; hires, raises and shipping lift it. Under 40 the product slips a point a month, under 25 people quit, over 80 the team ships faster.
- A rising market bar (new): customers expect quality of 35 plus 1 a month. Every point you fall behind adds 2% to churn, so a company that stops investing in product decays.
- An in-game advisor gives one plain-English hint a month, and 12 badges reward specific achievements.
- Co-founder buyout costs $30k and 8 quality, and removes one founder salary for good. The spec's "+10 points of stake" did not fit a model where the player already holds the whole founder block.
- A delayed compliance rule ends when you pay a fine.
- "Lay off one person" removes the most recent hire.
- You can pick 0, 1 or 2 moves a month.
- Daily companies get their starting cash set so runway lands in the 16 to 20 month range.
- Move previews show this month's numbers before the month's event.
- The engine purity rule is enforced by a test instead of an ESLint rule.
- The spec's daily leaderboard was replaced by a personal 30-day history stored in the browser, with par scores and challenge links for comparison.
- Founder savings, stagnation checks, hire traits, sectors, company quirks, VC personalities, the pivot, weekly crises, the IPO ending and cosmetics are additions beyond the spec.
