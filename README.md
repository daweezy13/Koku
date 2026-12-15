# Koku

**What if the money in your Solana wallet had been in gold, Bitcoin or the S&P 500 instead? Koku shows you, in hindsight.**

Koku reads any Solana wallet, prices every token with the Coingecko API, and sets the portfolio beside three references over 30 days, 90 days, 6 months or a year: one commodity, one coin and one stock or index. Gold, Bitcoin and the S&P 500 are the defaults, and each can be swapped for silver, oil, Ethereum, Solana, the Nasdaq, Nvidia or Tesla. It shows what the same money would have done in each, by how many points it differs, and at what risk: volatility, max drawdown, Sharpe, beta and correlation, concentration, and which holdings drove the result.

![The same starting amount in the portfolio, gold, Bitcoin and Nvidia over 90 days](docs/screenshots/benchmarks.png)

> Live app: https://koku-app.vercel.app
> Demo video (2:33): https://x.com/0xdgw/status/2132704567376896031
> Launch post: https://x.com/0xdgw/status/2132704565443407875

**In numbers:** ten reference assets across three sectors, ten Coingecko endpoints, four time windows, and one question answered in a sentence.

Built for **Long Tail: a Coingecko API Hackathon on Solana**, Analytics track.

## Why Analytics

The track asks for insight people read and share: what the numbers mean, not just the numbers.

- **The insight is hindsight.** A balance says what you have. Koku says what the same money would have done in gold, in Bitcoin, in the S&P 500, or in silver, oil, the Nasdaq, Nvidia or Tesla, over the same days, and states it as one sentence before any chart.
- **It is accurate about its limits.** The headline replays what the wallet holds today, not what was paid or when, and says so in the sentence itself: "Held over the last 90 days, the portfolio you have today would have lost 40%." That answers whether these were good things to hold. Whether they were traded well is answered separately, in Exits and in the actual return. Koku also leaves out any asset with no price on the first day rather than guessing, tells a busy wallet when its trades were sampled, and does not call a smaller loss a win.
- **It is made to be shared.** One tap produces a card with the return and the gap to each reference. The link carries numbers only, never the wallet address.
- **It only exists because of the long tail.** Tokenized gold, silver, oil and stocks sit in the same Coingecko API as a memecoin's pool candles, so a Solana wallet and the S&P 500 can be priced from one source and compared day by day.

The app is organised as five tabs, with a guided overview that points to each one (keys 1 to 5 jump between them):

| Tab | What it answers |
| --- | --- |
| Overview | Portfolio value, a plain-English verdict, the three scorecards (each with a Swap control for its reference), and a guide with a live teaser for every other tab |
| Holdings | An allocation donut by token or by coin type, every token with its entry price and return, and realized and unrealized PnL |
| Benchmarks | Your portfolio and each reference from the same starting day, as a percentage or, with a starting amount typed in, in dollars; where each ended up beside up to 3 other wallets; risk side by side; and what drove the return |
| Exits | The exit review and exit ladder what-ifs, with a price chart of your buys and sells for each coin you sold |
| Leaderboard | Your rank and entry price against each coin's top traders |

Then it gets personal:

- **Exit review (paper hands report).** Every coin the wallet sold in the last six months, priced at what the sale got, what those tokens are worth today, and what they would have fetched at their later top. A score from 0 to 100 says how much of what you sold you sold too early.
- **Exit ladder what-ifs.** Pick a ladder (cautious 1.5x/2x/3x, balanced 2x/5x/10x, degen 5x/10x/25x) and Koku replays every coin you bought against its daily highs: which rungs would have filled and how much better or worse off you'd be than what you actually did.
- **You vs the top traders.** For each coin you traded, your rank against Coingecko's 50 most profitable wallets on it, and how many of them paid more per token than you.
- **Compare with friends.** Paste up to three other wallets, a friend's or a public one, and they join the chart. The ranking covers everyone, benchmarks included, by % return over the same window. Each wallet is replayed the same way as yours, and the list stays in your browser.
- **A share card for X.** One tap posts your scorecard with a generated 1200×630 card: your return, the points won or lost against each benchmark, and, if you choose, what selling early cost or saved you. The link carries numbers only, never the wallet address.

## Screenshots

The demo wallet over 90 days. The chart at the top of this page is the Benchmarks tab with Nvidia swapped in for the S&P 500 and a starting amount set.

**Overview.** The verdict in a sentence, and one scorecard per reference, each with a Swap control.

![Overview](docs/screenshots/overview.png)

**Exits.** What each sale fetched, what those tokens are worth today, and what they would have fetched at their later peak.

![Exits](docs/screenshots/exits.png)

**The share card.** The return and the gap to each reference, with no address on it.

![Share card](docs/screenshots/share.png)

## How it works

1. Sign in with Phantom (one free message signature, no transaction) or try the demo wallet.
2. The server route `/api/portfolio` pulls the wallet's token balances and onchain PnL from Coingecko.
3. `/api/history` pulls daily prices for the top holdings and the three benchmarks.
4. The browser replays the portfolio over the chosen window and compares it, rebased to 100, with each benchmark.
5. `/api/regret` pulls six months of the wallet's swaps and daily candles for the coins it traded most, for the paper hands report and the ladder.
6. `/api/rivals` pulls each traded coin's top traders, so the wallet can be ranked against them.
7. `/s` serves the share link's preview tags, and `/api/card` draws the card picture at the edge.

### Method, stated plainly

- **Today's amounts held fixed.** The chart answers "if I had held exactly this portfolio for the whole window, how would it have done?" It does not reconstruct past trades. Realized PnL from Coingecko's onchain PnL endpoint is shown separately, with unrealized PnL counted only on coins the wallet holds today.
- **No backfilling.** A token with no price on the window's first day is left out of the replay rather than guessed at, and the chart says what share of the portfolio it covers.
- **References:** every reference is priced from the same Coingecko source as the portfolio. Commodities: gold is PAX Gold (`pax-gold`), silver is Kinesis Silver (`kinesis-silver`), oil is the tokenized United States Oil Fund (`united-states-oil-fund-ondo-tokenized`). Crypto: `bitcoin`, `ethereum`, `solana`. Equities: SPYx (`sp500-xstock`), QQQx (`nasdaq-xstock`), NVDAx (`nvidia-xstock`) and TSLAx (`tesla-xstock`), the tokenized trackers on Solana. A reference with no price on the first day of the period is left out, and the page says so.
- **Percentages first.** Everything is a percentage change from the first day of the period. Typing a starting amount, or using what the portfolio was worth on that day, shows the same lines in dollars.
- **Wording.** A portfolio that is up "beat" a reference; one that is down "lost less than" it. Koku does not call a smaller loss a win.
- **Exits:** a swap from a token into SOL or a stablecoin is a sell, the reverse is a buy. Buys and sells of the same coin on the same UTC day are netted, so round trips don't count as exits. "At the top" values each sale at the highest daily high from the day after it. Anomalous trades flagged by Coingecko are skipped. Very active wallets return more swaps than one read covers, so Koku samples each window and says how many days the sample spans.
- **Ladders:** each rung sells a quarter of what was bought, at that multiple of the average entry price, on the first day the daily high reaches it; the last quarter is held at today's price. "Actual" is what you got for the same tokens: your sales after the first buy, up to the amount bought, plus whatever of it you still hold at today's price.
- **Leaderboard:** your rank is by realized profit against Coingecko's top traders for each of your biggest coins. Entry prices more than 10x from the median are left out of the price comparison.
- **Stats:** daily simple returns, volatility annualized with √365, Sharpe with a 0% risk-free rate, beta and correlation over days both series have.

## How Coingecko API is used

All market data comes from the Coingecko Pro API, called only from server routes so the key never reaches the browser.

| Endpoint | Used for |
| --- | --- |
| `GET /onchain/wallets/{address}/balances?networks=solana` | Token balances, USD price, value and 24h change for the wallet, and for each wallet you compare against |
| `GET /onchain/wallets/{address}/pnl?networks=solana` | Realized and unrealized PnL, per token |
| `GET /coins/{id}/market_chart` | Daily history for coins with a Coingecko id and for the ten references (tokenized gold, silver, oil and stocks, plus Bitcoin, Ethereum and Solana) |
| `GET /coins/solana/contract/{mint}/market_chart` | Daily history for SPL tokens priced by mint address |
| `GET /onchain/networks/solana/wallets/{address}/trades` | Six months of the wallet's swaps, read in 29-day windows, for the paper hands report and the ladders |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/day` | Daily highs and closes for each traded coin, from its most-used pool |
| `GET /onchain/networks/solana/tokens/{mint}/top_traders` | The 50 most profitable traders on each coin the wallet traded |
| `GET /coins/{id}` | Categories for coins with a Coingecko id, which become the coin-type tags |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Categories and Coingecko id for SPL tokens known only by mint |
| `GET /search` | Finding a Coingecko id for a token by symbol when the mint has none |

Responses are cached in memory and at the edge (60 seconds for balances, 10 to 30 minutes for trades, candles, top traders and history) to stay well inside rate limits. "Data by Coingecko API" is shown on every screen that shows data. A first full read of a wallet makes up to about 60 Coingecko calls by the limits in the code (2 for balances and PnL, up to 25 price histories, up to 14 pages of trades, up to 12 pool candle series, up to 6 top-trader lists), cached from 60 seconds to 30 minutes, so 1,000 wallets a day is at most 60,000 calls.

## How Solana is used

- The portfolio is read **onchain** from a Solana wallet address.
- Users **sign in with their Solana wallet** (Phantom or any injected wallet) by signing a short plain-text message in the Sign-In With Solana style. Koku checks the ed25519 signature in the browser against the wallet's public key, so only a wallet you can sign for opens. Signing is free: no transaction, nothing moves. Signed-in wallets are remembered in this browser only.
- Every holding is a Solana asset, identified by its SPL mint.
- The paper hands report and the ladders are built from the wallet's own onchain swaps on Solana DEXes, priced at the pools they traded in.
- The trader ranking compares the wallet with other Solana wallets trading the same SPL tokens.

## Built during the hackathon (from Dec 12, 2026)

Everything in this repository was written during the hackathon, starting Dec 12 2026: the Coingecko data layer, the portfolio replay and risk analytics, the benchmark comparison, the paper hands report and exit ladders, the top trader ranking, the wallet comparison, wallet sign-in, the share card and the whole interface.

## Run it locally

Requires Node 18+ and a Coingecko API key with access to the onchain wallet endpoints.

```bash
git clone https://github.com/daweezy13/Koku.git
cd Koku
npm install
cp .env.example .env   # then put your own key in .env
npm run dev            # http://localhost:5173
```

```bash
npm test        # analytics unit tests
npm run build   # type-check and production build
```

### Environment variables

| Name | Where | What |
| --- | --- | --- |
| `COINGECKO_API_KEY` | server only | Your Coingecko Pro API key. Never commit it. |
| `VITE_DEMO_ADDRESS` | browser, optional | Overrides the public Solana address behind the "Try a demo wallet" button |

## Demo video

The videos are a [Remotion](https://www.remotion.dev) project in [`video/`](video), with two cuts built from the same captures of the app on the demo wallet:

- `KokuDemo`, 2 minutes 33 seconds: the hindsight question, then all five tabs, one claim at a time, each beside the Coingecko endpoint behind it.
- `KokuPromo`, about 45 seconds: the hindsight question and four of the views, for posting.

```bash
cd video
npm install
npx playwright install chromium   # once, for the capture step
npm run capture                   # screenshot the live app and read the figures the videos quote
npm run studio                    # preview and tweak in the browser
npm run render                    # export out/koku-demo.mp4 at 1080p
npm run render:promo              # export out/koku-promo.mp4
```

`npm run capture` opens the demo wallet, saves every state the videos show to `video/public/screens`, and writes the element positions and current figures to `video/src/capture.json`. Camera moves, highlights and every number on screen are built from that file, so nothing is typed in by hand and re-running it refreshes both videos when the wallet's numbers move. To capture a local build without an API key, run `npm run dev` in the repo root and pass `--url http://localhost:5173 --api https://koku-app.vercel.app`.

The scenes are in `video/src/Root.tsx`. The backing track is synthesized from scratch by `npm run music` (no samples), so it is free to publish. To add narration, save it as `video/public/voiceover.mp3` and run `npm run render:voiced`; the music drops under it.

## What's next

The comparison is not yet matched to your cost basis: two wallets holding the same coins today get the same verdict, whenever they bought. The personal version puts each buy into the reference on the day it was made, for the amount spent, so the answer becomes "the $4,000 you put into this coin in March would be $X in gold". Koku already reads the buys; what it needs is complete trade history, which very active wallets exceed in one read today.

## Deploy

Import the repo into Vercel, set `COINGECKO_API_KEY` in the project's environment variables, and deploy. The `/api` routes run as Vercel Edge Functions; everything else is a static Vite build.

## Stack

Vite, React 18, TypeScript, Recharts, Vitest, Vercel Edge Functions, @vercel/og for the share card.

## Disclaimer

Not financial advice. Past performance says nothing certain about the future.

Data by [Coingecko API](https://www.coingecko.com/en/api).
