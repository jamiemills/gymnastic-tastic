import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { createGameServer } from '../server/server.ts';
import { buildMeetQuestions } from '../src/questions.ts';

const outDir = process.env.SMOKE_OUT || '/tmp/opencode/gymnastic-smoke';
fs.mkdirSync(outDir, { recursive: true });
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-smoke-'));
const app = createGameServer({
  dbPath: path.join(tempDir, 'smoke.db'),
  root: path.resolve(import.meta.dirname, '..', 'dist'),
  rateLimit: { perWindow: 100, perHour: 1000 },
});
await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
const address = app.server.address();
if (!address || typeof address === 'string') throw new Error('No server address');
const base = `http://127.0.0.1:${address.port}`;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
});
const errors = [];
const logs = [];
page.on('console', (message) => {
  const text = `${message.type()}: ${message.text()}`;
  logs.push(text);
  if (message.type() === 'error') errors.push(text);
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

try {
  await page.goto(`${base}/?seed=12345`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#app[data-ready="true"]', { timeout: 10000 });
  await page.screenshot({ path: path.join(outDir, 'title.png'), fullPage: false });
  const title = await page.locator('h1').innerText();
  if (!title.toLowerCase().includes('gymnastic')) throw new Error(`Unexpected title: ${title}`);
  await page.fill('#setup-name', 'Smoke Gymnast');
  await page.click('[data-action="start"]');
  await page.waitForSelector('.intro-panel', { timeout: 5000 });
  await page.screenshot({ path: path.join(outDir, 'intro.png'), fullPage: false });
  await page.click('[data-action="apparatus-start"]');
  await page.waitForSelector('.question-panel', { timeout: 5000 });
  await page.screenshot({ path: path.join(outDir, 'question.png'), fullPage: false });
  const questions = buildMeetQuestions('11-13', 'both', 12345);
  const first = questions[0].question;
  const correctIndex = first.choices.indexOf(first.answer);
  await page.click(`.choice >> nth=${correctIndex}`);
  await page.waitForSelector('.gesture-hint', { timeout: 5000 });
  const gestureVisible = await page.locator('.gesture-hint').count();
  if (gestureVisible > 0) {
    await page.screenshot({ path: path.join(outDir, 'gesture.png'), fullPage: false });
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('No viewport');
    await page.mouse.move(viewport.width * 0.78, viewport.height * 0.5);
    await page.mouse.down();
    for (let step = 1; step <= 10; step += 1) {
      const t = step / 10;
      await page.mouse.move(viewport.width * (0.78 - 0.54 * t), viewport.height * 0.5);
    }
    for (let step = 1; step <= 10; step += 1) {
      const t = step / 10;
      await page.mouse.move(viewport.width * (0.24 + 0.54 * t), viewport.height * 0.5);
    }
    await page.mouse.up();
    await page.waitForTimeout(720);
    await page.screenshot({ path: path.join(outDir, 'animation.png'), fullPage: false });
    await page.waitForTimeout(520);
    await page.screenshot({ path: path.join(outDir, 'animation2.png'), fullPage: false });
  }
  await page.waitForSelector('.scorecard-panel', { timeout: 8000 });
  await page.screenshot({ path: path.join(outDir, 'scorecard.png'), fullPage: false });
  console.log(`SMOKE OK title="${title.trim()}" out=${outDir}`);
  if (errors.length) {
    console.error('Console errors:');
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('SMOKE FAILED');
  console.error(error);
  for (const log of logs.slice(-30)) console.error(log);
  await page.screenshot({ path: path.join(outDir, 'failure.png'), fullPage: false }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
