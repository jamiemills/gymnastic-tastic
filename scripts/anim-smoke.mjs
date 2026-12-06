import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { createGameServer } from '../server/server.ts';

const outDir = process.env.SMOKE_OUT || '/tmp/opencode/gymnastic-anims';
fs.mkdirSync(outDir, { recursive: true });
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-anims-'));
const app = createGameServer({
  dbPath: path.join(tempDir, 'anims.db'),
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

async function captureMove(apparatusIndex, variantIndex, label) {
  if ((await page.locator('.tryout-card').count()) === 0) {
    if ((await page.locator('.tryout-move-card').count()) > 0) {
      await page.click('[data-action="tryout-menu"]');
    }
    await page.waitForSelector('.tryout-card', { timeout: 5000 });
  }
  await page.click(`.tryout-card >> nth=${apparatusIndex}`);
  await page.waitForSelector('.tryout-move-card', { timeout: 5000 });
  await page.click(`.tryout-move-card >> nth=${variantIndex}`);
  await page.waitForSelector('.gesture-hint', { timeout: 5000 });
  await page.click('[data-action="coach"]');
  await page.waitForTimeout(850);
  await page.screenshot({ path: path.join(outDir, `${label}-a.png`), fullPage: false });
  await page.waitForTimeout(420);
  await page.screenshot({ path: path.join(outDir, `${label}-b.png`), fullPage: false });
  await page.waitForSelector('.scorecard-panel', { timeout: 7000 });
  await page.click('[data-action="tryout-next"]');
  await page.waitForSelector('.tryout-move-card', { timeout: 5000 });
}

try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('#app[data-ready="true"]', { timeout: 10000 });
  await page.click('[data-action="tryout-open"]');
  await page.waitForSelector('.tryout-panel', { timeout: 5000 });
  await captureMove(0, 0, 'floor-easy');
  await captureMove(0, 1, 'floor-hard');
  await captureMove(1, 0, 'beam-easy');
  await captureMove(1, 1, 'beam-hard');
  await captureMove(2, 0, 'vault-easy');
  await captureMove(2, 1, 'vault-hard');
  await captureMove(3, 0, 'bar-easy');
  await captureMove(3, 1, 'bar-hard');
  await captureMove(4, 0, 'tramp-easy');
  await captureMove(4, 1, 'tramp-hard');
  console.log(`ANIM SMOKE OK out=${outDir}`);
  if (errors.length) {
    console.error('Console errors:');
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('ANIM SMOKE FAILED');
  console.error(error);
  await page.screenshot({ path: path.join(outDir, 'failure.png'), fullPage: false }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
