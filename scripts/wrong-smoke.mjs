import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { createGameServer } from '../server/server.ts';
import { buildMeetQuestions } from '../src/questions.ts';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-wrong-'));
const app = createGameServer({
  dbPath: path.join(tempDir, 'wrong.db'),
  root: path.resolve(import.meta.dirname, '..', 'dist'),
  rateLimit: { perWindow: 100, perHour: 1000 },
});
await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
const address = app.server.address();
if (!address || typeof address === 'string') throw new Error('No server address');
const base = `http://127.0.0.1:${address.port}`;
const seed = 4444;
const questions = buildMeetQuestions('11-13', 'both', seed);
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

try {
  await page.goto(`${base}/?seed=${seed}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#app[data-ready="true"]', { timeout: 10000 });
  await page.fill('#setup-name', 'Wrong Smoke');
  await page.click('[data-action="start"]');
  await page.waitForSelector('.intro-panel', { timeout: 5000 });
  await page.click('[data-action="apparatus-start"]');
  await page.waitForSelector('.question-panel', { timeout: 5000 });
  const question = questions[0].question;
  const correct = question.choices.indexOf(question.answer);
  const wrong = question.choices.findIndex((_, index) => index !== correct);
  await page.click(`.choice >> nth=${wrong}`);
  await page.waitForSelector('.scorecard-panel', { timeout: 9000 });
  const text = await page.locator('.scorecard-panel').innerText();
  if (!text.includes('STYLE-ONLY ATTEMPT')) throw new Error(`Wrong answer was not style-only: ${text.slice(0, 200)}`);
  await page.click('[data-action="scorecard-next"]');

  // Let the second question time out.
  await page.waitForSelector('.question-panel', { timeout: 5000 });
  await page.waitForSelector('.scorecard-panel', { timeout: 16000 });
  const timeoutText = await page.locator('.scorecard-panel').innerText();
  if (!timeoutText.includes('STYLE-ONLY ATTEMPT')) throw new Error('Timeout was not style-only');

  console.log('WRONG SMOKE OK');
  if (errors.length) {
    console.error('Console errors:');
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('WRONG SMOKE FAILED');
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => app.server.close(resolve));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
