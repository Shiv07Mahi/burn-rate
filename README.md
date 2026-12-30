# Burn Rate

A browser game where you run a B2B software startup for 36 months and try not to run out of cash.

You start with 16 to 20 months of runway. Every month you pick up to 2 of 4 moves, deal with a random event, and decide when to raise money and on what terms. When VCs want in, you name your own valuation. After you raise, your board sets targets and can fire you. From month 24, buyers may offer to buy the company. Your score is what you walk away with after the exit waterfall. Everyone gets the same company, the same market and the same luck each day, so scores on the daily leaderboards are comparable.

**Three modes.** Easy (Garage): $1M in the bank, a calm first 6 months and an advisor note on every move. Medium (Seed): the standard game. Hard (Funding winter): $400k, investors who want a burn multiple of 2 or less, and shocks that hit without warning. Hard unlocks after a Medium game that pays you $1M or more. Each mode has its own daily leaderboard.

**Market eras.** Each day's market is normal, a 2021-style boom, 2022-style rate hikes or a 2008-style crash. Eras change ad costs, churn, how keen VCs are, valuations, debt rates and exit prices. They are made-up scenarios inspired by those periods, not historical data. Practice runs let you pick one.

**A computer rival.** Practice runs can add a rival startup that plays the same game on its own seed with a fixed policy. Whoever has the better product wins more of the new signups. It runs in your browser, so it costs nothing to host.

The game is the wrapper. The point is the engine underneath: a monthly cash flow model with unit economics, a cap table with dilution and liquidation preferences, an exit waterfall, and a Monte Carlo harness that plays thousands of games.

## Look and feel

Two themes, switchable from the top bar and saved per player. **Pixel** is the default: pixel art, drawn by hand as sprite maps and rendered to canvas with no smoothing: a night city with a pile of cash on fire on the landing page, and an office in the game where every hire sits at a desk, the servers blink, the cash pile shrinks with your runway and a barrel burns as hot as your net burn. Runway is a burning fuse. Type is Pixelify Sans and Silkscreen for display, Inter for reading and JetBrains Mono for numbers. **Futuristic** turns the same scenes into neon holograms on a moving perspective grid, with glass panels and Chakra Petch type.

**Music.** "Runway" is an original chiptune loop written for the game (`src/music/score.ts`) and synthesised live with WebAudio: square lead, pulse arpeggio, triangle bass and noise drums at 132 BPM. The Futuristic theme plays it on detuned saw synths with an echo. Nothing is downloaded, so there is no licence to worry about. It only starts after you press the music button. `npx tsx scripts/render-music.ts out.wav 24 pixel` renders the same notes to a WAV file for trailers. Sound effects are separate, optional chiptune blips.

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

**Valuation duel.** When a round closes, each interested VC has a hidden top price between 0.85x and 1.35x of the fair price. You name your pre-money as a revenue multiple with one slider. VCs whose top price is below your ask walk. Ask too low and you give away more of the company than you needed to. You get one shot per round, or you can take the VCs' own price.

**The board.** Signing a term sheet puts the lead investor on your board. Every 6 months the board wants MRR up 35%. Hitting the target raises their confidence. Missing it is a strike, and two strikes get you fired: the company is sold at 3x ARR and you keep your shares. The board also votes on big moves (venture debt, price cuts, layoffs, enterprise deals). The chance a vote passes is their confidence, shown on the card.

**Exit offers.** From month 24, every 3 months, a buyer may offer 3x to 6x ARR (scaled by the market era) if MRR is at least $15k. Accepting ends the game with that sale.

**Exit.** At an acquisition or the end of month 36, the exit pays debt first, then preferences from the newest round to the oldest, then common. Non-participating investors take the larger of their preference or their as-converted share.

**The costliest decision.** At the end, the engine replays your game once for every month and every other pair of moves you were offered, and names the one decision that cost you the most.

**Determinism.** Every random draw comes from a named stream keyed by seed, purpose and month (cyrb128 hash, sfc32 generator). A different move in month 7 never changes your luck in month 8. Game logic uses only `+ - * /`, `floor`, `round`, `min` and `max`. A test fails the build if the engine uses `Math.random`, the clock, power functions or UI code.

## Leaderboard and anti-cheat

The browser submits the seed, the mode, the full decision list (including valuation asks and exit choices), a nickname and an anonymous device id. The server replays the decision list with the same engine and computes the score itself. It never trusts a score from the client. A list with a move that was not on offer is rejected.

Scores live in an Upstash Redis sorted set per day and mode (`lb:YYYY-MM-DD` for Medium, `lb:easy:YYYY-MM-DD`, `lb:hard:YYYY-MM-DD`), one entry per device or per account, kept for 90 days. Submits are rate limited to 10 per device and 30 per IP address per hour.

## Accounts (optional)

Players can make an account with a username and password to keep their unlocks, badges, best payouts, theme and music setting across devices. Guests can do everything except that.

- Passwords are hashed with bcrypt (cost 10). Sessions are HS256 tokens signed with `AUTH_SECRET`, valid for 30 days.
- Everything is stored in the same Upstash Redis: `user:<name>` and `prog:<name>`. No email, no real name. There is no password reset, because there is no email.
- Sign-ups are limited to 5 per IP address per hour, and sign-ins to 20 per IP and 10 per account per 15 minutes.
- Progress merges so it only grows: unlocks and badges are kept, best scores only go up.

## Simulation harness

```bash
npm run sim -- --games 10000 --bot all --mode all
```

Six bots play the daily-style seeds: random, do nothing, growth at all costs, frugal, balanced and greedy lookahead. The report (`sim/out/report.json`) has survival rates, outcome splits, payouts, how often each stage was raised, how often each move was picked and how each event affects survival.

Latest run, 10,000 seeds per bot per mode (`burnrate-2027-01-01` onwards, each with that day's market era). "Alive" means the bot did not run out of cash: it reached month 36, sold the company, or was fired with shares left.

**Easy (Garage)**

| Bot | Alive | Reached month 36 | Sold | Fired | Zombie | Median death month | Median payout | 90th pct payout |
|---|---|---|---|---|---|---|---|---|
| Random | 54.9% | 11.5% | 31.6% | 11.8% | 0.0% | 22 | $0k | $3.2M |
| Do nothing | 98.6% | 97.9% | 0.7% | 0.0% | 0.0% | 36 | $1.4M | $3.6M |
| Growth at all costs | 24.6% | 11.9% | 12.5% | 0.1% | 0.0% | 22 | $0k | $7.2M |
| Frugal | 100.0% | 100.0% | 0.0% | 0.0% | 91.8% | - | $143k | $307k |
| Balanced | 97.9% | 15.1% | 72.0% | 10.8% | 0.0% | 21 | $1.7M | $5.6M |
| Greedy lookahead | 95.4% | 66.8% | 20.1% | 8.5% | 0.1% | 32 | $4.8M | $44.6M |

**Medium (Seed)**

| Bot | Alive | Reached month 36 | Sold | Fired | Zombie | Median death month | Median payout | 90th pct payout |
|---|---|---|---|---|---|---|---|---|
| Random | 14.1% | 1.6% | 7.4% | 5.2% | 0.0% | 12 | $0k | $27k |
| Do nothing | 0.8% | 0.6% | 0.2% | 0.0% | 0.0% | 19 | $0k | $0k |
| Growth at all costs | 6.7% | 1.8% | 4.9% | 0.1% | 0.0% | 7 | $0k | $0k |
| Frugal | 96.4% | 96.4% | 0.0% | 0.0% | 93.4% | 31 | $95k | $214k |
| Balanced | 50.8% | 1.5% | 35.9% | 13.4% | 0.0% | 20 | $0k | $2.0M |
| Greedy lookahead | 68.6% | 44.7% | 17.4% | 6.5% | 2.8% | 28 | $902k | $28.1M |

**Hard (Funding winter)**

| Bot | Alive | Reached month 36 | Sold | Fired | Zombie | Median death month | Median payout | 90th pct payout |
|---|---|---|---|---|---|---|---|---|
| Random | 0.2% | 0.0% | 0.2% | 0.0% | 0.0% | 10 | $0k | $0k |
| Do nothing | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 14 | $0k | $0k |
| Growth at all costs | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 6 | $0k | $0k |
| Frugal | 77.0% | 77.0% | 0.0% | 0.0% | 76.7% | 30 | $73k | $141k |
| Balanced | 11.3% | 0.1% | 10.6% | 0.6% | 0.0% | 17 | $0k | $394k |
| Greedy lookahead | 13.7% | 7.8% | 5.3% | 0.6% | 1.7% | 22 | $0k | $299k |

The headline stat: **of 10,000 random founders on Medium, 14.1% avoided going broke.** The median one ran out of cash in month 12.

Against the balance targets: on Medium the greedy lookahead bot survives 68.6%, just under the 70% cap, and the balanced bot 50.8%. Frugal play still survives 96.4% of the time, but 93.4% of games end as a zombie with a median payout of $95k, so playing safe keeps you alive and poor. On Easy, doing nothing at all survives, because $1M lasts the whole game; good play still pays more. Hard is hard: the best bot survives 13.7% outside of zombie runs.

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
3. For accounts, open Settings > Environment Variables and add `AUTH_SECRET`: any random string of 32 or more characters. Keep it secret. Without it, accounts are switched off and everything else still works.
4. Redeploy. The leaderboard works once the Redis variables exist.
5. Optional: Vercel puts a login in front of preview links by default. To share those links, switch off Settings > Deployment Protection > Vercel Authentication. The main domain is always public.

Everything runs on Vercel's and Upstash's free tiers. There is no paid service in the stack.

## Project layout

```
src/engine/   params.ts config.ts state.ts rng.ts company.ts economics.ts moves.ts events.ts
              fundraise.ts captable.ts waterfall.ts score.ts game.ts rival.ts replay.ts
              preview.ts share.ts advisor.ts achievements.ts
src/music/    score.ts (the chiptune, shared by the browser synth and the WAV renderer)
src/ui/       screens (home, play, pitch, end, leaderboard, engine, about), pixel sprites
              and scenes, components, sound, storage, API client
api/          submit.ts leaderboard.ts auth.ts progress.ts (Vercel functions)
server/       leaderboard and account logic, Upstash adapter
scripts/      render-music.ts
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
