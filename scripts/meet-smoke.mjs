import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { createGameServer } from '../server/server.ts';
import { buildMeetQuestions } from '../src/questions.ts';

const outDir = process.env.SMOKE_OUT || '/tmp/opencode/gymnastic-meet';
fs.mkdirSync(outDir, { recursive: true });
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-meet-'));
const app = createGameServer({
  dbPath: path.join(tempDir, 'meet.db'),
  root: path.resolve(import.meta.dirname, '..', 'dist'),
  rateLimit: { perWindow: 100, perHour: 1000 },
});
await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
const address = app.server.address();
if (!address || typeof address === 'string') throw new Error('No server address');
const base = `http://127.0.0.1:${address.port}`;
const seed = 24680;
const questions = buildMeetQuestions('11-13', 'both', seed);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
});
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

try {
  await page.goto(`${base}/?seed=${seed}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#app[data-ready="true"]', { timeout: 10000 });
  await page.fill('#setup-name', 'Meet Smoke');
  await page.click('[data-action="start"]');
  await page.waitForSelector('.intro-panel', { timeout: 5000 });

  for (let apparatus = 0; apparatus < 5; apparatus += 1) {
    if (await page.locator('.intro-panel').count()) {
      await page.click('[data-action="apparatus-start"]');
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const index = apparatus * 3 + attempt;
      await page.waitForSelector('.question-panel', { timeout: 7000 });
      const question = questions[index].question;
      const correctIndex = question.choices.indexOf(question.answer);
      if (correctIndex < 0) throw new Error(`No correct choice for question ${index}`);
      await page.click(`.choice >> nth=${correctIndex}`);
      await page.waitForSelector('.gesture-hint', { timeout: 7000 });
      if (index === 4) {
        await page.screenshot({ path: path.join(outDir, 'vault-gesture.png'), fullPage: false });
      }
      await page.click('[data-action="coach"]');
      if (index === 0 || index === 3 || index === 6 || index === 9 || index === 12) {
        await page.waitForTimeout(720);
        await page.screenshot({ path: path.join(outDir, `anim-${apparatus}.png`), fullPage: false });
      }
      await page.waitForSelector('.scorecard-panel', { timeout: 8000 });
      if (index === 4) {
        await page.screenshot({ path: path.join(outDir, 'vault-scorecard.png'), fullPage: false });
      }
      await page.click('[data-action="scorecard-next"]');
    }
    await page.waitForSelector('.summary-panel', { timeout: 5000 });
    if (apparatus === 4) {
      await page.screenshot({ path: path.join(outDir, 'summary.png'), fullPage: false });
    }
    await page.click('[data-action="apparatus-next"]');
  }

  await page.waitForSelector('.results-panel', { timeout: 7000 });
  await page.screenshot({ path: path.join(outDir, 'results.png'), fullPage: false });
  const resultText = await page.locator('.results-panel').innerText();
  if (!resultText.includes('MEET COMPLETE')) throw new Error('Results panel missing heading');

  await page.fill('#result-name', 'Meet Smoke');
  await page.click('[data-action="save-score"]');
  await page.waitForTimeout(1200);
  const savedText = await page.locator('.results-panel').innerText();
  if (!savedText.includes('Saved') && !savedText.includes('Could not save')) {
    throw new Error(`Unexpected save state: ${savedText.slice(-200)}`);
  }
  await page.screenshot({ path: path.join(outDir, 'saved.png'), fullPage: false });

  const downloadPromise = page.waitForEvent('download', { timeout: 6000 }).catch(() => null);
  await page.click('[data-action="share"]');
  const download = await downloadPromise;
  if (!download) throw new Error('Share card did not trigger a download fallback');
  await download.saveAs(path.join(outDir, 'share.png'));

  await page.click('[data-action="leaderboard"]');
  await page.waitForSelector('.board-panel', { timeout: 5000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, 'board.png'), fullPage: false });
  const boardText = await page.locator('.board-panel').innerText();
  if (!boardText.includes('Meet Smoke')) throw new Error('Saved score missing from leaderboard');

  console.log(`MEET SMOKE OK out=${outDir}`);
  if (errors.length) {
    console.error('Console errors:');
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('MEET SMOKE FAILED');
  console.error(error);
  await page.screenshot({ path: path.join(outDir, 'failure.png'), fullPage: false }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
