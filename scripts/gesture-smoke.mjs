import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { createGameServer } from '../server/server.ts';
import { buildMeetQuestions } from '../src/questions.ts';

const outDir = process.env.SMOKE_OUT || '/tmp/opencode/gymnastic-gestures';
fs.mkdirSync(outDir, { recursive: true });
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-gestures-'));
const app = createGameServer({
  dbPath: path.join(tempDir, 'gestures.db'),
  root: path.resolve(import.meta.dirname, '..', 'dist'),
  rateLimit: { perWindow: 100, perHour: 1000 },
});
await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
const address = app.server.address();
if (!address || typeof address === 'string') throw new Error('No server address');
const base = `http://127.0.0.1:${address.port}`;
const seed = 97531;
const questions = buildMeetQuestions('11-13', 'both', seed);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
const viewport = page.viewportSize();
if (!viewport) throw new Error('No viewport');

async function waitScorecardAndNext() {
  await page.waitForSelector('.scorecard-panel', { timeout: 9000 });
  const text = await page.locator('.scorecard-panel').innerText();
  if (!text.includes('EXECUTION') || text.includes('STYLE-ONLY ATTEMPT')) {
    throw new Error(`Bad scorecard: ${text.slice(0, 200)}`);
  }
  await page.click('[data-action="scorecard-next"]');
}

async function answer(index) {
  await page.waitForSelector('.question-panel', { timeout: 8000 });
  const question = questions[index].question;
  const correctIndex = question.choices.indexOf(question.answer);
  if (correctIndex < 0) throw new Error(`No answer at ${index}`);
  await page.click(`.choice >> nth=${correctIndex}`);
  await page.waitForSelector('.gesture-hint', { timeout: 7000 });
}

async function finishWithCoach() {
  await page.click('[data-action="coach"]');
  await waitScorecardAndNext();
}

async function finishApparatus() {
  await page.waitForSelector('.summary-panel', { timeout: 6000 });
  await page.click('[data-action="apparatus-next"]');
}

async function swipe(points, delay = 0) {
  if (delay) await page.waitForTimeout(delay);
  await page.mouse.move(points[0][0] * viewport.width, points[0][1] * viewport.height);
  await page.mouse.down();
  for (let i = 1; i < points.length; i += 1) {
    await page.mouse.move(points[i][0] * viewport.width, points[i][1] * viewport.height, { steps: 4 });
  }
  await page.mouse.up();
}

function circle(cx, cy, radius, clockwise) {
  const points = [];
  for (let i = 0; i <= 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2 * (clockwise ? 1 : -1) - Math.PI / 2;
    points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
  }
  return points;
}

try {
  await page.goto(`${base}/?seed=${seed}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#app[data-ready="true"]', { timeout: 10000 });
  await page.fill('#setup-name', 'Gesture Smoke');
  await page.click('[data-action="start"]');
  await page.waitForSelector('.intro-panel', { timeout: 5000 });

  // Floor: coach all three.
  await page.click('[data-action="apparatus-start"]');
  for (let i = 0; i < 3; i += 1) {
    await answer(i);
    await finishWithCoach();
  }
  await finishApparatus();

  // Beam: coach all three.
  await page.click('[data-action="apparatus-start"]');
  for (let i = 0; i < 3; i += 1) {
    await answer(3 + i);
    await finishWithCoach();
  }
  await finishApparatus();

  // Vault: real tuck tap, coach, real layout hold.
  await page.click('[data-action="apparatus-start"]');
  await answer(6);
  await swipe([[0.5, 0.72], [0.5, 0.48]]);
  await page.waitForFunction(() => document.querySelector('.gesture-hint')?.textContent?.includes('Finish the shape'), null, { timeout: 3000 });
  await page.screenshot({ path: path.join(outDir, 'vault-tap-prompt.png'), fullPage: false });
  await page.mouse.click(viewport.width * 0.5, viewport.height * 0.62);
  await waitScorecardAndNext();
  await answer(7);
  await finishWithCoach();
  await answer(8);
  await swipe([[0.5, 0.8], [0.5, 0.2]], 150);
  await page.waitForFunction(() => document.querySelector('.gesture-hint')?.textContent?.includes('Hold the shape'), null, { timeout: 3000 });
  await page.screenshot({ path: path.join(outDir, 'vault-hold-prompt.png'), fullPage: false });
  await page.mouse.move(viewport.width * 0.5, viewport.height * 0.62);
  await page.mouse.down();
  await page.waitForTimeout(760);
  await page.mouse.up();
  await waitScorecardAndNext();
  await finishApparatus();

  // High bar: real release, coach, real Kovacs loop.
  await page.click('[data-action="apparatus-start"]');
  await answer(9);
  await swipe([[0.5, 0.76], [0.5, 0.18]], 520);
  await waitScorecardAndNext();
  await answer(10);
  await finishWithCoach();
  await answer(11);
  await swipe(
    [
      [0.5, 0.56],
      [0.33, 0.38],
      [0.5, 0.2],
      [0.68, 0.38],
      [0.5, 0.56],
    ],
    120,
  );
  await waitScorecardAndNext();
  await finishApparatus();

  // Trampoline: real backflip, coach, real frontflip.
  await page.click('[data-action="apparatus-start"]');
  await answer(12);
  await swipe(circle(0.5, 0.42, 0.24, false), 600);
  await waitScorecardAndNext();
  await answer(13);
  await finishWithCoach();
  await answer(14);
  await swipe(circle(0.5, 0.42, 0.24, true), 600);
  await waitScorecardAndNext();
  await finishApparatus();

  await page.waitForSelector('.results-panel', { timeout: 7000 });
  await page.screenshot({ path: path.join(outDir, 'results.png'), fullPage: false });
  console.log(`GESTURE SMOKE OK out=${outDir}`);
  if (errors.length) {
    console.error('Console errors:');
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('GESTURE SMOKE FAILED');
  console.error(error);
  await page.screenshot({ path: path.join(outDir, 'failure.png'), fullPage: false }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
