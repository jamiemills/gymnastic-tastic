import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { createGameServer } from '../../server/server.ts';

let tempDir = '';
let app: ReturnType<typeof createGameServer>;
let base = '';

function scorePayload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Ava Star',
    ageBand: '11-13',
    questionMode: 'both',
    apparatusScores: {
      floor: 11.2,
      beam: 10.8,
      vault: 11.5,
      'high-bar': 10.2,
      trampoline: 11,
    },
    points: 5120,
    durationMs: 420000,
    clientId: 'client-abc-123',
    ...overrides,
  };
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-test-'));
  app = createGameServer({
    dbPath: path.join(tempDir, 'gym.db'),
    root: path.resolve(import.meta.dirname, '../..'),
    rateLimit: { perWindow: 100, perHour: 1000 },
  });
  await new Promise<void>((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const address = app.server.address();
  if (!address || typeof address === 'string') throw new Error('no server address');
  base = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => app.server.close(() => resolve()));
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('health responds', async () => {
  const response = await fetch(`${base}/api/health`);
  assert.equal(response.status, 200);
  const body = (await response.json()) as { ok: boolean };
  assert.equal(body.ok, true);
});

test('score posts, ranks and appears on the all-time board', async () => {
  const response = await fetch(`${base}/api/leaderboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(scorePayload()),
  });
  assert.equal(response.status, 201);
  const body = (await response.json()) as { rank: number; entry: { name: string; stars: number } };
  assert.equal(body.rank, 1);
  assert.equal(body.entry.name, 'Ava Star');
  assert.equal(body.entry.stars, 2);

  const board = await fetch(`${base}/api/leaderboard?limit=50`);
  const boardBody = (await board.json()) as { entries: Array<{ name: string; totalScore: number }> };
  assert.equal(boardBody.entries[0].name, 'Ava Star');
  assert.equal(boardBody.entries[0].totalScore, 54.7);

  const weekly = await fetch(`${base}/api/leaderboard?period=weekly&limit=50`);
  const weeklyBody = (await weekly.json()) as { period: string; entries: unknown[] };
  assert.equal(weeklyBody.period, 'weekly');
  assert.equal(weeklyBody.entries.length, 1);
});

test('duplicate score inside the window is suppressed', async () => {
  const response = await fetch(`${base}/api/leaderboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(scorePayload()),
  });
  assert.equal(response.status, 200);
  const board = await fetch(`${base}/api/leaderboard?limit=50`);
  const boardBody = (await board.json()) as { entries: unknown[] };
  assert.equal(boardBody.entries.length, 1);
});

test('bad names and scores are rejected', async () => {
  const badName = await fetch(`${base}/api/leaderboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(scorePayload({ name: 'A' })),
  });
  assert.equal(badName.status, 400);
  const badScore = await fetch(`${base}/api/leaderboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(scorePayload({ apparatusScores: { floor: 99 } })),
  });
  assert.equal(badScore.status, 400);
});

test('static traversal and private files are blocked', async () => {
  const traversal = await fetch(`${base}/..%2fpackage.json`);
  assert.equal(traversal.status, 404);
  const serverFile = await fetch(`${base}/server/server.ts`);
  assert.equal(serverFile.status, 404);
});

test('rate limiting rejects a second immediate post', async () => {
  const limited = createGameServer({
    dbPath: path.join(tempDir, 'limited.db'),
    root: path.resolve(import.meta.dirname, '../..'),
    rateLimit: { perWindow: 1, perHour: 100 },
  });
  await new Promise<void>((resolve) => limited.server.listen(0, '127.0.0.1', resolve));
  const address = limited.server.address();
  if (!address || typeof address === 'string') throw new Error('no server address');
  const limitedBase = `http://127.0.0.1:${address.port}`;
  try {
    const make = (clientId: string) =>
      fetch(`${limitedBase}/api/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scorePayload({ clientId, name: `Name ${clientId.slice(-2)}` })),
      });
    assert.equal((await make('client-rate-001')).status, 201);
    assert.equal((await make('client-rate-001')).status, 429);
  } finally {
    await new Promise<void>((resolve) => limited.server.close(() => resolve()));
  }
});
