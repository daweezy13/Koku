// Retakes the README's four screenshots from the live app on the demo wallet.
// Usage: node scripts/readme-shots.mjs [--url https://koku-app.vercel.app]
import { chromium } from 'playwright';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const i = process.argv.indexOf('--url');
const BASE = i === -1 ? 'https://koku-app.vercel.app' : process.argv[i + 1];
const out = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'screenshots');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 880 }, deviceScaleFactor: 2 });
await page.addInitScript(() => localStorage.setItem('koku.tour.v1', '1'));

const settled = async () => {
  await page.waitForTimeout(1200);
  await page.waitForFunction(() => !document.querySelector('.loading') && !/Loading/.test(document.body.innerText), null, { timeout: 60000 });
  await page.waitForTimeout(1800);
};
const shot = async (name) => {
  await page.mouse.move(30, 700);
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(out, `${name}.png`) });
  console.log(`saved ${name}.png`);
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Try the demo wallet' }).first().click();
await page.locator('.hero-card').waitFor({ timeout: 60000 });
await settled();
const hide = page.locator('.next-close');
if (await hide.count()) await hide.first().click();
await page.evaluate(() => window.scrollTo(0, 0));
await shot('overview');

// Benchmarks, with one reference swapped and a starting amount, to show both controls in use.
await page.keyboard.press('3');
await settled();
await page.locator('.ref-bar select').nth(2).selectOption('nvda');
await settled();
await page.locator('.ref-actions button').first().click();
await page.evaluate(() => window.scrollTo(0, 150));
await shot('benchmarks');
await page.locator('.ref-bar select').nth(2).selectOption('spx');
await page.evaluate(() => localStorage.removeItem('koku.stake.v1'));

await page.keyboard.press('4');
await settled();
await page.evaluate(() => window.scrollTo(0, 150));
await shot('exits');

await page.keyboard.press('1');
await settled();
await page.evaluate(() => window.scrollTo(0, 0));
await page.getByRole('button', { name: 'Share your scorecard' }).click();
await page.locator('.share-sheet').waitFor();
await page.waitForFunction(
  () => !document.querySelector('.share-loading') && !/Drawing your card/.test(document.querySelector('.share-sheet')?.innerText ?? ''),
  null,
  { timeout: 30000 },
);
await page.waitForTimeout(1200);
await shot('share');

await browser.close();
