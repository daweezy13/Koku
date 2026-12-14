// Captures every app state the video shows, plus the figures the captions quote.
// Usage: node scripts/capture.mjs [--url https://koku-app.vercel.app] [--api <origin>] [--dry-run]
// --api sends the page's /api calls to another origin, so a local build (npm run dev, no API key needed)
// can be captured against the deployed data routes: --url http://localhost:5173 --api https://koku-app.vercel.app
// Writes public/screens/*.jpg and src/capture.json. --dry-run walks the app and prints the figures only.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const URL = flag('url', 'https://koku-app.vercel.app');
const API = flag('api', null);
const DRY = args.includes('--dry-run');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const screens = join(root, 'public', 'screens');
const VW = 1440;
const VH = 1000;

const shots = {};

/** Union of the page-coordinate boxes of everything a locator matches. */
const rectOf = async (locator) => {
  const boxes = await locator.evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left + scrollX, y: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY };
    }),
  );
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x: Math.round(x),
    y: Math.round(y),
    w: Math.round(Math.max(...boxes.map((b) => b.r)) - x),
    h: Math.round(Math.max(...boxes.map((b) => b.b)) - y),
  };
};

const shoot = async (page, name, { full = true, rects = {}, settle = 900 } = {}) => {
  await page.waitForTimeout(settle);
  const h = full ? await page.evaluate(() => document.documentElement.scrollHeight) : page.viewportSize().height;
  const out = {};
  for (const [key, locator] of Object.entries(rects)) {
    const r = await rectOf(locator);
    if (!r) throw new Error(`${name}: nothing matched for "${key}"`);
    out[key] = r;
  }
  shots[name] = { w: page.viewportSize().width, h, rects: out };
  if (!DRY) await page.screenshot({ path: join(screens, `${name}.jpg`), type: 'jpeg', quality: 92, fullPage: full });
  console.log(`${DRY ? 'checked' : 'captured'} ${name} (${shots[name].w} x ${h})`);
};

const loaded = async (page) => {
  await page.waitForTimeout(1200);
  await page.waitForFunction(() => !document.querySelector('.loading') && !/Loading/.test(document.body.innerText), null, {
    timeout: 60000,
  });
  await page.waitForTimeout(1800);
};

const openDemo = async (page) => {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Try the demo wallet' }).first().click();
  await page.locator('.hero-card').waitFor({ timeout: 60000 });
  await loaded(page);
  // The first-visit guide cards are not part of the product tour the video gives.
  const hideGuide = page.locator('.next-close');
  if (await hideGuide.count()) await hideGuide.first().click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(40, 700);
};

const newPage = async (options) => {
  const page = await browser.newPage(options);
  // Mark the first-visit tour as seen, so its invitation does not sit over the landing page.
  await page.addInitScript(() => localStorage.setItem('koku.tour.v1', '1'));
  if (API) {
    await page.route(
      // Data routes only: a dev server also serves shared source modules from /api/_lib.
      (u) => u.pathname.startsWith('/api/') && !u.pathname.startsWith('/api/_lib/'),
      async (route) => {
        const u = new globalThis.URL(route.request().url());
        try {
          await route.fulfill({ response: await route.fetch({ url: API + u.pathname + u.search }) });
        } catch {
          await route.abort();
        }
      },
    );
  }
  return page;
};

const period = (scope, label) => scope.locator('button', { hasText: new RegExp(`^${label}$`) }).first();
const text = async (locator) => (await locator.first().innerText()).replace(/\s+/g, ' ').trim();

const browser = await chromium.launch();
if (!DRY) await mkdir(screens, { recursive: true });

const page = await newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2 });

// Landing
await page.goto(URL, { waitUntil: 'networkidle' });
const signIn = page.getByRole('button', { name: 'Sign in with your wallet' }).first();
const demo = page.getByRole('button', { name: 'Try the demo wallet' }).first();
await page.mouse.move(40, 700);
const landingRects = { signIn, demo, headline: page.locator('h1').first() };
await shoot(page, 'landing', { rects: landingRects, settle: 2500 });
await signIn.hover();
await shoot(page, 'landing-hover', { rects: landingRects });

// Overview
await openDemo(page);
const hero = page.locator('.hero-card');
const overviewRects = {
  hero,
  verdict: page.locator('.verdict'),
  periods: period(hero, '30D').locator('..'),
  p90: period(hero, '90D'),
  scoreboard: page.locator('.scoreboard'),
  share: page.getByRole('button', { name: 'Share your scorecard' }),
  equity: page.locator('.score-card').nth(2),
  swap: page.locator('.score-card').nth(2).locator('.ref-swap'),
};
await period(hero, '30D').click();
await page.mouse.move(700, 620);
await loaded(page);
await shoot(page, 'overview-30d', { rects: overviewRects });
await period(hero, '90D').click();
await page.mouse.move(700, 620);
await loaded(page);
await shoot(page, 'overview-90d', { rects: overviewRects });
const verdictHead = await text(page.locator('.verdict h1'));
const verdictSub = await text(page.locator('.verdict .verdict-sub'));
// Each scorecard reads "vs Gold ... Gold -13.9% You -35.8%": the benchmark's own return is the first percentage after its name.
const benchmarks = await page.locator('.score-card').evaluateAll((cards) =>
  cards.map((c) => {
    const name = (c.querySelector('.score-name')?.textContent ?? '').replace(/^vs\s+/, '').trim();
    const meta = (c.querySelector('.score-meta')?.textContent ?? '').replace(/\s+/g, ' ');
    const m = meta.match(/([−-]?[\d.]+)%/);
    return { name, pct: m ? Number(m[1].replace('−', '-')) : null };
  }),
);

// Phone
const phone = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await openDemo(phone);
await shoot(phone, 'phone', { full: false });
await phone.keyboard.press('3');
await loaded(phone);
await shoot(phone, 'phone-benchmarks', { full: false });
await phone.close();

// Swap the equities reference, to show the picker, then put the default back.
await overviewRects.swap.locator('select').selectOption('nvda');
await page.mouse.move(700, 620);
await loaded(page);
await shoot(page, 'overview-swap', { rects: overviewRects });
const swapped = await page.locator('.score-card').nth(2).evaluate((c) => {
  const meta = (c.querySelector('.score-meta')?.textContent ?? '').replace(/\s+/g, ' ');
  const m = meta.match(/([−-]?[\d.]+)%/);
  return { name: (c.querySelector('.score-name')?.textContent ?? '').replace(/^vs\s+/, '').trim(), pct: m ? Number(m[1].replace('−', '-')) : null };
});
await overviewRects.swap.locator('select').selectOption('spx');
await loaded(page);

// Share sheet
await overviewRects.share.click();
const sheet = page.locator('.share-sheet');
await sheet.waitFor();
const cardDrawn = () =>
  page.waitForFunction(
    () => !document.querySelector('.share-loading') && !/Drawing your card/.test(document.querySelector('.share-sheet')?.innerText ?? ''),
    null,
    { timeout: 30000 },
  );
await cardDrawn();
const shareRects = {
  sheet,
  night: sheet.locator('button', { hasText: /^Night$/ }),
  gold: sheet.locator('button', { hasText: /^Gold$/ }),
};
await shoot(page, 'share-night', { full: false, rects: shareRects, settle: 1500 });
await shareRects.gold.click();
await page.waitForTimeout(300);
await cardDrawn();
await shoot(page, 'share-gold', { full: false, rects: shareRects, settle: 1500 });
await page.keyboard.press('Escape');

// Holdings
await page.keyboard.press('2');
await loaded(page);
const firstHolding = page.locator('.holding-wrap .holding').first();
const holdingsRects = {
  pnl: page.locator('.card', { has: page.getByRole('heading', { name: 'Trading PnL' }) }),
  list: page.locator('.card', { has: page.locator('.seg') }),
  seg: page.locator('.seg'),
  byType: page.locator('.seg button', { hasText: 'By type' }),
  mix: page.locator('.donut, .donut-legend'),
  first: firstHolding,
};
await shoot(page, 'holdings', { rects: holdingsRects });
await holdingsRects.byType.click();
await page.mouse.move(700, 300);
await shoot(page, 'holdings-type', { rects: holdingsRects, settle: 1500 });
const firstSymbol = (await text(firstHolding)).split(' ')[0];
await firstHolding.click();
await page.mouse.move(1340, 300);
await loaded(page);
await shoot(page, 'holdings-open', { rects: { ...holdingsRects, open: page.locator('.holding-wrap.is-open') } });

// Benchmarks
await page.keyboard.press('3');
await loaded(page);
const compare = page.locator('.card.compare');
const benchRects = {
  periods: period(page.locator('body'), '30D').locator('..'),
  p90: period(page.locator('body'), '90D'),
  race: page.locator('.card', { has: page.locator('.legend-item') }),
  refs: page.locator('.ref-bar'),
  compare,
  standings: compare.locator('.standings'),
  add: compare.locator('.compare-add'),
  risk: page.locator('.card', { has: page.locator('.risk-table') }),
  riskRow: page.locator('.risk-row:not(.head)').nth(1),
  drivers: page.locator('.card', { has: page.getByRole('heading', { name: 'What drove the return' }) }),
};
await period(benchRects.periods, '30D').click();
await page.mouse.move(60, 400);
await loaded(page);
await shoot(page, 'benchmarks-30d', { rects: benchRects });
await benchRects.p90.click();
await page.mouse.move(60, 400);
await loaded(page);
await shoot(page, 'benchmarks-90d', { rects: benchRects });
const standingText = await text(compare);
// A starting amount turns the percentages into dollars: use what this portfolio was worth on day one.
const useThen = benchRects.refs.locator('.ref-actions button').first();
const stakeRect = await rectOf(useThen);
await useThen.click();
await page.mouse.move(60, 400);
await shoot(page, 'benchmarks-stake', { rects: benchRects, settle: 1500 });
shots['benchmarks-90d'].rects.useThen = stakeRect;
const stake = await benchRects.refs.locator('.stake-input input').inputValue();
await benchRects.riskRow.hover();
await shoot(page, 'benchmarks-risk', { rects: benchRects });
await page.evaluate(() => localStorage.removeItem('koku.stake.v1'));

// Exits
await page.keyboard.press('4');
await loaded(page);
const paper = page.locator('.card.paper');
const plan = (name) => paper.locator('button', { hasText: new RegExp(`^${name}`) }).first();
// The staged-selling section only appears when a coin's trade data is complete enough to replay.
await page.waitForTimeout(3000);
const hasLadder = (await paper.locator('.ladder').count()) > 0;
const exitRects = {
  hero: paper.locator('.paper-hero'),
  headline: paper.locator('.paper-line'),
  sales: paper.locator('.sales'),
  ...(hasLadder
    ? { ladder: paper.locator('.ladder'), cautious: plan('Cautious'), balanced: plan('Balanced'), degen: plan('Degen') }
    : {}),
};
await shoot(page, 'exits', { rects: exitRects });
const exitLine = await text(exitRects.headline);
if (hasLadder) {
  await exitRects.cautious.click();
  await shoot(page, 'exits-cautious', { rects: exitRects });
  await exitRects.balanced.click();
} else {
  console.log('exits: no staged-selling section for this wallet right now, so the video leaves that sentence out');
}

// Leaderboard
await page.keyboard.press('5');
await loaded(page);
const rival = page.locator('.rival').first();
await shoot(page, 'leaderboard', {
  rects: { card: page.locator('.card.rivals'), list: page.locator('.rival-list'), first: rival },
});
const rivalSymbol = (await text(rival)).split(' ')[0];
const rivalLine = await text(rival.locator('.rival-line'));

await browser.close();

const need = (value, what) => {
  if (!value) throw new Error(`Could not read ${what} from the app. Check the selectors in scripts/capture.mjs.`);
  return value;
};
const ret = need(verdictHead.match(/(lost|gained|made|grown|fallen|is down|is up)?\s*([−-]?[\d.,]+%)/), 'the 90-day return');
const place = need(standingText.match(/(\d+(?:st|nd|rd|th)) of (\d+)/), 'the standing');
if (benchmarks.length !== 3 || benchmarks.some((b) => b.pct === null)) need(null, 'the three benchmark returns');
const versus = need(rivalLine.match(/(cheaper|pricier) than (\d+) of (\d+)/), 'the top trader comparison');

const facts = {
  capturedAt: new Date().toISOString().slice(0, 10),
  verdictHead,
  verdictSub,
  returnPct: ret[2].replace(/^[−-]/, ''),
  benchmarks,
  swapped,
  stake: Number(stake),
  returnDown: /lost|fallen|down/.test(verdictHead) || /^[−-]/.test(ret[2]),
  place: place[1],
  placeOf: place[2],
  exitLine,
  hasLadder,
  firstHolding: firstSymbol,
  rivalSymbol,
  rivalSide: versus[1],
  rivalBeat: versus[2],
  rivalOf: versus[3],
};

console.log(facts);
if (!DRY) {
  await writeFile(join(root, 'src', 'capture.json'), JSON.stringify({ facts, shots }, null, 2) + '\n');
  console.log('wrote src/capture.json');
}
