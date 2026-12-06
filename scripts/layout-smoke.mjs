import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { createGameServer } from '../server/server.ts';

const outDir = process.env.SMOKE_OUT || '/tmp/opencode/gymnastic-layouts';
fs.mkdirSync(outDir, { recursive: true });
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-layout-'));
const app = createGameServer({
  dbPath: path.join(tempDir, 'layout.db'),
  root: path.resolve(import.meta.dirname, '..', 'dist'),
  rateLimit: { perWindow: 100, perHour: 1000 },
});
await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
const address = app.server.address();
if (!address || typeof address === 'string') throw new Error('No server address');
const base = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({ headless: true });
const errors = [];

try {
  for (const [name, width, height] of [
    ['iphone', 390, 844],
    ['ipad', 820, 1180],
    ['desktop', 1440, 900],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`${name} console: ${message.text()}`);
    });
    page.on('pageerror', (error) => errors.push(`${name} pageerror: ${error.message}`));
    await page.goto(`${base}/?seed=1234`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#app[data-ready="true"]', { timeout: 10000 });
    await page.screenshot({ path: path.join(outDir, `${name}-title.png`), fullPage: false });
    await page.fill('#setup-name', 'Layout Test');
    await page.click('[data-action="start"]');
    await page.waitForSelector('.intro-panel', { timeout: 5000 });
    await page.screenshot({ path: path.join(outDir, `${name}-intro.png`), fullPage: false });
    await page.click('[data-action="apparatus-start"]');
    await page.waitForSelector('.question-panel', { timeout: 5000 });
    await page.screenshot({ path: path.join(outDir, `${name}-question.png`), fullPage: false });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (overflow) throw new Error(`${name} has horizontal overflow`);
    await page.close();
  }
  console.log(`LAYOUT SMOKE OK out=${outDir}`);
  if (errors.length) {
    console.error('Console errors:');
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('LAYOUT SMOKE FAILED');
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
