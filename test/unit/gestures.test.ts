import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOVES_BY_ID } from '../../src/data.ts';
import { evaluateGesture } from '../../src/gesture.ts';
import type { GestureCapture, Point } from '../../src/types.ts';

function strokeFor(points: Point[], durationMs = 600) {
  return { points, durationMs };
}

const floor = MOVES_BY_ID.get('floor-standing-bhs');
const vault = MOVES_BY_ID.get('vault-layout');
const bar = MOVES_BY_ID.get('high-bar-flyaway');
if (!floor || !vault || !bar) throw new Error('missing test moves');

test('tracing the target path scores highly', () => {
  const capture: GestureCapture = {
    strokes: [strokeFor(floor.gesture.strokes[0], 900)],
    startDelayMs: 0,
    holdMs: 0,
    tapCount: 0,
  };
  const result = evaluateGesture(floor, capture);
  assert.ok(result.pathQuality > 0.9, `path ${result.pathQuality}`);
  assert.ok(result.traceQuality > 0.8, `trace ${result.traceQuality}`);
});

test('a wrong shape scores low', () => {
  const capture: GestureCapture = {
    strokes: [strokeFor([{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.9 }], 900)],
    startDelayMs: 0,
    holdMs: 0,
    tapCount: 0,
  };
  const result = evaluateGesture(floor, capture);
  assert.ok(result.pathQuality < 0.5, `path ${result.pathQuality}`);
});

test('a hold improves the vault layout timing quality', () => {
  const capture: GestureCapture = {
    strokes: [strokeFor(vault.gesture.strokes[0], 620)],
    startDelayMs: 0,
    holdMs: 700,
    tapCount: 0,
  };
  const result = evaluateGesture(vault, capture);
  assert.ok(result.timingQuality > 0.8, `timing ${result.timingQuality}`);
});

test('release timing is rewarded', () => {
  const capture: GestureCapture = {
    strokes: [strokeFor(bar.gesture.strokes[0], 420)],
    startDelayMs: 520,
    holdMs: 0,
    tapCount: 0,
  };
  const result = evaluateGesture(bar, capture);
  assert.ok(result.timingQuality > 0.8, `timing ${result.timingQuality}`);
});
