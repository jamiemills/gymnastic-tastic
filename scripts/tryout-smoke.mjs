import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { createGameServer } from '../server/server.ts';

const outDir = process.env.SMOKE_OUT || '/tmp/opencode/gymnastic-tryout';
fs.mkdirSync(outDir, { recursive: true });
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-tryout-'));
const app = createGameServer({
  dbPath: path.join(tempDir, 'tryout.db'),
  root: path.resolve(import.meta.dirname, '..', 'dist'),
  rateLimit: { perWindow: 100, perHour: 1000 },
});
await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
const address = app.server.address();
if (!address || typeof address === 'string') throw new Error('No server address');
const base = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

async function coachAndScore() {
  await page.waitForSelector('.gesture-hint', { timeout: 5000 });
  await page.click('[data-action="coach"]');
  await page.waitForSelector('.scorecard-panel', { timeout: 9000 });
  const text = await page.locator('.scorecard-panel').innerText();
  if (!text.includes('TRY-OUT SCORECARD')) throw new Error(`Bad try-out scorecard: ${text.slice(0, 160)}`);
}

try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('#app[data-ready="true"]', { timeout: 10000 });
  await page.click('[data-action="tryout-open"]');
  await page.waitForSelector('.tryout-panel', { timeout: 5000 });
  await page.screenshot({ path: path.join(outDir, 'menu.png'), fullPage: false });
  if ((await page.locator('.tryout-card').count()) !== 5) throw new Error('Expected five apparatus cards');

  await page.click('.tryout-card >> nth=0');
  await page.waitForSelector('.tryout-move-card', { timeout: 5000 });
  await page.screenshot({ path: path.join(outDir, 'moves.png'), fullPage: false });
  await page.click('.tryout-move-card >> nth=0');
  await coachAndScore();
  await page.screenshot({ path: path.join(outDir, 'scorecard.png'), fullPage: false });

  // Enter on a try-out scorecard must stay in try-out, not open the meet result screen.
  await page.keyboard.press('Enter');
  await page.waitForSelector('.tryout-move-card', { timeout: 5000 });
  if ((await page.locator('.results-panel').count()) > 0) throw new Error('Enter jumped to meet results');

  // HUD exit from a try-out aim screen must return to the try-out menu.
  await page.click('.tryout-move-card >> nth=0');
  await page.waitForSelector('.gesture-hint', { timeout: 5000 });
  await page.click('[data-action="tryout-exit"]');
  await page.waitForSelector('.tryout-card', { timeout: 5000 });

  const board = await fetch(`${base}/api/leaderboard?limit=5`).then((response) => response.json());
  if (board.entries.length !== 0) throw new Error('Try-out wrote to the leaderboard');

  // Routine on beam.
  await page.click('[data-action="tryout-mode"][data-value="routine"]');
  await page.click('[data-action="tryout-mode"][data-value="routine"]');
  await page.click('.tryout-card >> nth=1');
  for (let i = 0; i < 3; i += 1) {
    await coachAndScore();
    if (i < 2) await page.click('[data-action="tryout-next"]');
  }
  await page.click('[data-action="tryout-next"]');
  await page.waitForSelector('.summary-panel', { timeout: 5000 });
  await page.screenshot({ path: path.join(outDir, 'summary.png'), fullPage: false });
  const summary = await page.locator('.summary-panel').innerText();
  if (!summary.includes('TRY-OUT ROUTINE COMPLETE')) throw new Error('Missing try-out summary');

  console.log(`TRYOUT SMOKE OK out=${outDir}`);
  if (errors.length) {
    console.error('Console errors:');
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('TRYOUT SMOKE FAILED');
  console.error(error);
  await page.screenshot({ path: path.join(outDir, 'failure.png'), fullPage: false }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
