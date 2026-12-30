# Burn Rate

A browser game where you run a B2B software startup for 36 months and try not to run out of cash.

You start with about $500k and 16 to 20 months of runway. Every month you pick up to 2 of 4 moves, deal with a random event, and decide when to raise money and on what terms. Your score is what you walk away with after the exit waterfall. Everyone gets the same company and the same luck each day, so scores on the daily leaderboard are comparable.

The game is the wrapper. The point is the engine underneath: a monthly cash flow model with unit economics, a cap table with dilution and liquidation preferences, an exit waterfall, and a Monte Carlo harness that plays thousands of games.

## Look and feel

Pixel art, drawn by hand as sprite maps and rendered to canvas with no smoothing: a night city with a pile of cash on fire on the landing page, and an office in the game where every hire sits at a desk, the servers blink, the cash pile shrinks with your runway and a barrel burns as hot as your net burn. Runway is a burning fuse. Type is Pixelify Sans and Silkscreen for display, Inter for reading and JetBrains Mono for numbers. Sound effects are optional chiptune blips made with WebAudio.

First-time players get a five-step briefing, and a plain-English dictionary explains runway, burn, CAC, LTV, dilution, preferences and the rest. Every number has a tooltip with what it means and its formula.

## How the engine works

One month is one step of a pure function:

```ts
resolve(state, decision) -> state
```

The same TypeScript engine (`src/engine`, no dependencies) runs in three places: the browser, the leaderboard API, and the simulation harness. That is what makes server-side score checking and the survival stat honest.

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

**Exit.** At an acquisition or the end of month 36, the exit pays debt first, then preferences from the newest round to the oldest, then common. Non-participating investors take the larger of their preference or their as-converted share.

**The costliest decision.** At the end, the engine replays your game once for every month and every other pair of moves you were offered, and names the one decision that cost you the most.

**Determinism.** Every random draw comes from a named stream keyed by seed, purpose and month (cyrb128 hash, sfc32 generator). A different move in month 7 never changes your luck in month 8. Game logic uses only `+ - * /`, `floor`, `round`, `min` and `max`. A test fails the build if the engine uses `Math.random`, the clock, power functions or UI code.

## Leaderboard and anti-cheat

The browser submits the seed, the full decision list, a nickname and an anonymous device id. The server replays the decision list with the same engine and computes the score itself. It never trusts a score from the client. A list with a move that was not on offer is rejected.

Scores live in an Upstash Redis sorted set per day (`lb:YYYY-MM-DD`), one entry per device, kept for 90 days. Submits are rate limited to 10 per device and 30 per IP address per hour.

## Simulation harness

```bash
npm run sim -- --games 10000 --bot all
```

Six bots play the daily-style seeds: random, do nothing, growth at all costs, frugal, balanced and greedy lookahead. The report (`sim/out/report.json`) has survival rates, outcome splits, payouts, how often each stage was raised, how often each move was picked and how each event affects survival.

Latest run, 10,000 seeds per bot (`burnrate-2027-01-01` onwards):

| Bot | Alive at the end | Reached month 36 | Sold early | Zombie | Median month of death | 90th percentile payout | Raised Seed |
|---|---|---|---|---|---|---|---|
| Random | 11.8% | 9.3% | 2.5% | 0.0% | 12 | $0k | 18.4% |
| Do nothing | 0.1% | 0.1% | 0.0% | 0.0% | 19 | $0k | 0.0% |
| Growth at all costs | 4.8% | 0.1% | 4.7% | 0.0% | 7 | $0k | 32.1% |
| Frugal | 97.0% | 97.0% | 0.0% | 93.7% | 31 | $225k | 0.0% |
| Balanced | 42.4% | 33.5% | 8.9% | 0.1% | 22 | $6.0M | 39.4% |
| Greedy lookahead | 76.1% | 53.6% | 22.5% | 1.5% | 27 | $25.2M | 61.6% |

The headline stat: **of 10,000 random founders, 9.3% made it to month 36** (another 2.5% sold the company earlier).

Against the spec's balance targets: the random bot (11.8% alive) and the balanced bot (42.4%) land inside their ranges. Frugal play survives mostly as a zombie, as intended, but at 97% it is above the 70% cap. Greedy lookahead is at 76.1%, also above the cap, so a strong line exists for a player who models six months ahead. Growth at all costs dies too often to have the best 90th percentile payout. Series A and B are rare for every bot.

## Run it locally

```bash
npm install
npm run dev          # the game, without the leaderboard
npm test             # engine, property, API and UI tests
npm run sim          # the Monte Carlo harness
npm run test:e2e     # Playwright, needs a local browser: npx playwright install chromium
```

The leaderboard API runs as Vercel serverless functions in `api/`. To try it locally, run `vercel dev` with the Upstash variables from `.env.example`.

## Deploy on Vercel

1. Import this repository in Vercel. The framework is detected as Vite.
2. In the project, open Storage (or the Marketplace) and add **Upstash for Redis**, connected to this project. It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. Redeploy. The leaderboard works once those variables exist.

## Project layout

```
src/engine/   params.ts state.ts rng.ts company.ts economics.ts moves.ts events.ts
              fundraise.ts captable.ts waterfall.ts score.ts game.ts replay.ts preview.ts
              share.ts advisor.ts achievements.ts
src/ui/       screens (home, play, pitch, end, leaderboard, engine, about), pixel sprites
              and scenes, components, sound, storage, API client
api/          submit.ts leaderboard.ts (Vercel functions)
server/       leaderboard logic, Upstash adapter
sim/          bots.ts run.ts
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
