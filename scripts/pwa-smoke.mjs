import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { createGameServer } from '../server/server.ts';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-pwa-'));
const app = createGameServer({
  dbPath: path.join(tempDir, 'pwa.db'),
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

try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('#app[data-ready="true"]', { timeout: 10000 });
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
  if (!manifestHref) throw new Error('Missing manifest link');
  const manifest = await page.evaluate(async (href) => {
    const response = await fetch(href);
    return response.json();
  }, manifestHref);
  if (!manifest.name?.includes('Gymnastic-tastic')) throw new Error('Manifest name missing');
  if (!Array.isArray(manifest.icons) || manifest.icons.length < 3) throw new Error('Manifest icons missing');

  const swState = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const result = await Promise.race([
      navigator.serviceWorker.ready.then((registration) => (registration.active ? 'active' : 'registered')),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 6000)),
    ]);
    return result;
  });
  if (swState !== 'active' && swState !== 'registered') throw new Error(`Service worker not ready: ${swState}`);

  await page.waitForTimeout(500);
  await page.context().setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app[data-ready="true"]', { timeout: 10000 });
  const title = await page.locator('h1').innerText();
  if (!title.toLowerCase().includes('gymnastic')) throw new Error('Offline title missing');
  await page.context().setOffline(false);

  console.log(`PWA SMOKE OK sw=${swState} manifest=${manifest.short_name}`);
  if (errors.length) {
    console.error('Console errors:');
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('PWA SMOKE FAILED');
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
