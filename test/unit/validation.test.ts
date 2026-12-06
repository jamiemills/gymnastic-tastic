import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateScore } from '../../server/validate.ts';

function payload(overrides: Record<string, unknown> = {}) {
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

test('valid score is normalised and scored', () => {
  const result = validateScore(payload());
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.totalScore, 54.7);
  assert.equal(result.value.stars, 2);
  assert.equal(result.value.name, 'Ava Star');
});

test('names are cleaned and checked', () => {
  assert.equal(validateScore(payload({ name: '  Ava   Star  ' })).ok, true);
  assert.equal(validateScore(payload({ name: 'A' })).ok, false);
  assert.equal(validateScore(payload({ name: 'www.example.com' })).ok, false);
  assert.equal(validateScore(payload({ name: 'bad fuck word' })).ok, false);
});

test('invalid scores and totals are rejected', () => {
  assert.equal(validateScore(payload({ apparatusScores: { ...payload().apparatusScores, floor: 20 } })).ok, false);
  assert.equal(validateScore(payload({ totalScore: 10 })).ok, false);
  assert.equal(validateScore(payload({ durationMs: 1000 })).ok, false);
  assert.equal(validateScore(payload({ points: 999999 })).ok, false);
});

test('unknown age bands and modes are rejected', () => {
  assert.equal(validateScore(payload({ ageBand: '5-7' })).ok, false);
  assert.equal(validateScore(payload({ questionMode: 'everything' })).ok, false);
});
