import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOVES_BY_ID, starsFor } from '../../src/data.ts';
import { bestAttempt, buildApparatusResult, buildMeetResult, evaluateAttempt } from '../../src/scoring.ts';

const move = MOVES_BY_ID.get('floor-standing-bhs');
if (!move) throw new Error('missing test move');

test('a perfect correct attempt gets a full execution and stuck landing', () => {
  const result = evaluateAttempt(move, true, 1, 1);
  assert.equal(result.correct, true);
  assert.equal(result.execution, 10);
  assert.equal(result.judgesScore, 12);
  assert.equal(result.landing, 'stuck');
  assert.equal(result.points, 1000 + 100 + 50);
});

test('a poor but correct attempt is still scored and never fails', () => {
  const result = evaluateAttempt(move, true, 0.1, 0.1);
  assert.equal(result.correct, true);
  assert.ok(result.execution >= 5);
  assert.ok(result.judgesScore > 0);
  assert.equal(result.landing, 'hand-touch');
});

test('a wrong answer only earns style points', () => {
  const result = evaluateAttempt(move, false, 0, 0);
  assert.equal(result.correct, false);
  assert.equal(result.judgesScore, 0);
  assert.equal(result.execution, 0);
  assert.equal(result.landing, 'style-only');
  assert.equal(result.points, 100 + Math.round(move.difficulty * 25));
});

test('best attempt is the highest judges score', () => {
  const low = evaluateAttempt(move, true, 0.3, 0.3);
  const high = evaluateAttempt(move, true, 0.95, 0.9);
  assert.equal(bestAttempt([low, high])?.judgesScore, high.judgesScore);
});

test('meet total sums the best apparatus scores', () => {
  const apparatus = [
    buildApparatusResult('floor', [evaluateAttempt(move, true, 1, 1)]),
    buildApparatusResult('beam', [evaluateAttempt(move, true, 0.7, 0.7)]),
    buildApparatusResult('vault', [evaluateAttempt(move, true, 0.5, 0.5)]),
    buildApparatusResult('high-bar', [evaluateAttempt(move, true, 0.8, 0.8)]),
    buildApparatusResult('trampoline', [evaluateAttempt(move, true, 0.6, 0.6)]),
  ];
  const result = buildMeetResult('11-13', 'both', apparatus, 300000);
  const expected = apparatus.reduce((sum, entry) => sum + (entry.best?.judgesScore ?? 0), 0);
  assert.equal(result.totalScore, Math.round(expected * 10) / 10);
  assert.equal(result.stars, starsFor(result.totalScore));
  assert.ok(result.points > 0);
});
