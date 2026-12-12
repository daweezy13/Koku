# Koku

**Is your Solana bag actually beating gold, Bitcoin and the S&P 500?**

Koku reads any Solana wallet, prices every token with the Coingecko API, and races the portfolio against three benchmarks over 30 days, 90 days, 6 months or a year. It shows who is winning, by how many points, and at what risk: volatility, max drawdown, Sharpe, beta and correlation, concentration, and which holdings drove the result.

Built for **Long Tail: a Coingecko API Hackathon on Solana**, Trading & Financial Markets track.

> Live app: _add the Vercel link here_
> Demo video (3 min): _add the link here_

## Screenshots

_Add 2–4 screenshots or GIFs to `docs/` and link them here._

## How it works

1. Connect Phantom (read only, nothing is signed) or paste any Solana address.
2. The server route `/api/portfolio` pulls the wallet's token balances and onchain PnL from Coingecko.
3. `/api/history` pulls daily prices for the top holdings and the three benchmarks.
4. The browser replays the portfolio over the chosen window and compares it, rebased to 100, with each benchmark.

### Method, stated plainly

- **Today's amounts held fixed.** The chart answers "if I had held exactly this bag for the whole window, how would it have done?" It does not reconstruct past trades. Realized and unrealized PnL from Coingecko's onchain PnL endpoint are shown separately.
- **No backfilling.** A token with no price on the window's first day is left out of the replay rather than guessed at, and the chart says what share of the bag it covers.
- **Benchmarks:** Gold is PAX Gold (`pax-gold`), Bitcoin is `bitcoin`, and the S&P 500 is SPYx (`sp500-xstock`), the tokenized S&P 500 tracker, so all three are priced from the same Coingecko source as the bag.
- **Stats:** daily simple returns, volatility annualized with √365, Sharpe with a 0% risk-free rate, beta and correlation over days both series have.

## How Coingecko API is used

All market data comes from the Coingecko Pro API, called only from server routes so the key never reaches the browser.

| Endpoint | Used for |
| --- | --- |
| `GET /onchain/wallets/{address}/balances?networks=solana` | Token balances, USD price, value and 24h change for the wallet |
| `GET /onchain/wallets/{address}/pnl?networks=solana` | Realized and unrealized PnL, per token |
| `GET /coins/{id}/market_chart` | Daily history for coins with a Coingecko id and for the benchmarks |
| `GET /coins/solana/contract/{mint}/market_chart` | Daily history for SPL tokens priced by mint address |

Responses are cached in memory and at the edge (60 seconds for balances, 15 minutes for history) to stay well inside rate limits. "Data by Coingecko API" is shown on every screen that shows data.

## How Solana is used

- The portfolio is read **onchain** from a Solana wallet address.
- Users can **connect a Solana wallet** (Phantom or any injected wallet) to load their own address. The connection is read only: Koku never asks to sign or send anything.
- Every holding is a Solana asset, identified by its SPL mint.

## What's new since Dec 1

Everything in this repository was written during the hackathon, starting Dec 12 2026: the Coingecko data layer, the portfolio replay and risk analytics, the benchmark race and the whole interface.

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
| `VITE_DEMO_ADDRESS` | browser, optional | A public Solana address for the "Try a demo wallet" button |

## Deploy

Import the repo into Vercel, set `COINGECKO_API_KEY` in the project's environment variables, and deploy. The `/api` routes run as Vercel Edge Functions; everything else is a static Vite build.

## Stack

Vite, React 18, TypeScript, Recharts, Vitest, Vercel Edge Functions.

## Disclaimer

Not financial advice. Past performance says nothing certain about the future.

Data by [Coingecko API](https://www.coingecko.com/en/api).
