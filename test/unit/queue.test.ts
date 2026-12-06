import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { flushQueuedScores, queueScore, submitScore } from '../../src/leaderboard.ts';
import type { PendingScore } from '../../src/types.ts';

const PENDING_KEY = 'gymnastic-tastic-pending';

function payload(name: string): PendingScore {
  return {
    name,
    ageBand: '11-13',
    questionMode: 'both',
    apparatusScores: { floor: 10, beam: 10, vault: 10, 'high-bar': 10, trampoline: 10 },
    points: 1000,
    durationMs: 120000,
    clientId: 'client-queue-123',
  };
}

const originalLocalStorage = globalThis.localStorage;
const originalFetch = globalThis.fetch;

function installStorage(): Map<string, string> {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    },
  });
  return store;
}

beforeEach(() => {
  installStorage();
});

afterEach(() => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: originalLocalStorage });
  Object.defineProperty(globalThis, 'fetch', { configurable: true, value: originalFetch });
});

test('queueScore stores the latest five attempts', () => {
  for (let i = 0; i < 7; i += 1) queueScore(payload(`Runner ${i}`));
  const raw = localStorage.getItem(PENDING_KEY);
  assert.ok(raw);
  const queue = JSON.parse(raw) as PendingScore[];
  assert.equal(queue.length, 5);
  assert.equal(queue[0].name, 'Runner 2');
  assert.equal(queue[4].name, 'Runner 6');
});

test('flushQueuedScores clears successful submissions', async () => {
  queueScore(payload('Ava'));
  queueScore(payload('Bea'));
  const calls: string[] = [];
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as PendingScore;
      calls.push(body.name);
      return new Response(JSON.stringify({ rank: 1, entry: {} }), { status: 201 });
    },
  });
  await flushQueuedScores();
  assert.deepEqual(calls, ['Ava', 'Bea']);
  assert.equal(localStorage.getItem(PENDING_KEY), '[]');
});

test('flushQueuedScores keeps failed submissions', async () => {
  queueScore(payload('Ava'));
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async () => {
      throw new Error('offline');
    },
  });
  await flushQueuedScores();
  const raw = localStorage.getItem(PENDING_KEY);
  assert.ok(raw);
  const queue = JSON.parse(raw) as PendingScore[];
  assert.equal(queue.length, 1);
  assert.equal(queue[0].name, 'Ava');
});

test('submitScore surfaces server errors', async () => {
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async () => new Response(JSON.stringify({ error: 'name is not allowed' }), { status: 400 }),
  });
  await assert.rejects(() => submitScore(payload('Ava')), /name is not allowed/);
});
