import { clamp } from './data.ts';
import type { GestureCapture, GestureStroke, MoveDef, Point } from './types.ts';

const SAMPLE_COUNT = 32;

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function boundingBox(points: Point[]): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  return { minX, maxX, minY, maxY };
}

function normalize(points: Point[]): Point[] {
  if (points.length === 0) return [];
  const box = boundingBox(points);
  const width = Math.max(0.0001, box.maxX - box.minX);
  const height = Math.max(0.0001, box.maxY - box.minY);
  const scale = Math.max(width, height);
  return points.map((point) => ({
    x: (point.x - box.minX) / scale,
    y: (point.y - box.minY) / scale,
  }));
}

function resample(points: Point[], count: number): Point[] {
  if (points.length === 0) {
    return Array.from({ length: count }, () => ({ x: 0, y: 0 }));
  }
  if (points.length === 1) {
    return Array.from({ length: count }, () => ({ ...points[0] }));
  }
  const normalized = normalize(points);
  const lengths: number[] = [0];
  for (let i = 1; i < normalized.length; i += 1) {
    lengths.push(lengths[i - 1] + distance(normalized[i - 1], normalized[i]));
  }
  const total = lengths[lengths.length - 1] || 1;
  const result: Point[] = [];
  let segment = 0;
  for (let i = 0; i < count; i += 1) {
    const target = (i / (count - 1)) * total;
    while (segment < lengths.length - 2 && lengths[segment + 1] < target) {
      segment += 1;
    }
    const start = normalized[segment];
    const end = normalized[Math.min(segment + 1, normalized.length - 1)];
    const span = lengths[segment + 1] - lengths[segment] || 1;
    const t = clamp((target - lengths[segment]) / span, 0, 1);
    result.push({
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t,
    });
  }
  return result;
}

function pathDistance(user: Point[], target: Point[]): number {
  const a = resample(user, SAMPLE_COUNT);
  const b = resample(target, SAMPLE_COUNT);
  let total = 0;
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    total += distance(a[i], b[i]);
  }
  return total / SAMPLE_COUNT;
}

function durationQuality(actual: number, target: number, tolerance = 0.55): number {
  if (target <= 0) return 1;
  const error = Math.abs(actual - target) / target;
  return clamp(1 - error / tolerance, 0, 1);
}

function delayQuality(actual: number, target: number, tolerance: number): number {
  return clamp(1 - Math.abs(actual - target) / tolerance, 0, 1);
}

function longestStroke(strokes: GestureStroke[]): GestureStroke | null {
  let best: GestureStroke | null = null;
  let bestLength = 0;
  for (const stroke of strokes) {
    let length = 0;
    for (let i = 1; i < stroke.points.length; i += 1) {
      length += distance(stroke.points[i - 1], stroke.points[i]);
    }
    if (length > bestLength) {
      bestLength = length;
      best = stroke;
    }
  }
  return best;
}

export interface GestureEvaluation {
  pathQuality: number;
  timingQuality: number;
  traceQuality: number;
  note: string;
}

export function evaluateGesture(move: MoveDef, capture: GestureCapture): GestureEvaluation {
  const targetStroke = move.gesture.strokes[0] ?? [];
  const best = longestStroke(capture.strokes);
  if (!best || best.points.length < 2) {
    return {
      pathQuality: 0,
      timingQuality: 0,
      traceQuality: 0,
      note: 'No clear trace — the judges still scored the attempt.',
    };
  }

  const distanceToTarget = pathDistance(best.points, targetStroke);
  const pathQuality = clamp(1 - distanceToTarget / 0.34, 0, 1);
  let timingQuality = 0.5;
  let note = 'Clean shape.';

  if (move.skill === 'release') {
    timingQuality = delayQuality(capture.startDelayMs, 520, 360);
    note = timingQuality > 0.7 ? 'Released in the window.' : 'Release was a little early or late.';
  } else if (move.skill === 'apex') {
    timingQuality = delayQuality(capture.startDelayMs, 600, 420);
    note = timingQuality > 0.7 ? 'Perfect apex timing.' : 'Apex timing needs a little work.';
  } else if (move.skill === 'hold') {
    const holdQuality = durationQuality(capture.holdMs, move.gesture.secondaryTargetMs, 0.6);
    const tapQuality = capture.tapCount > 0 ? 0.78 : 0;
    timingQuality = move.gesture.secondary === 'tap' ? tapQuality : holdQuality;
    note = timingQuality > 0.7 ? 'Body shape held tight.' : 'Shape loosened before landing.';
  } else if (move.skill === 'rhythm') {
    timingQuality = durationQuality(best.durationMs, move.gesture.targetDurationMs, 0.7);
    note = timingQuality > 0.7 ? 'Great rhythm and rebound.' : 'Rhythm was slightly off.';
  } else if (move.skill === 'line') {
    timingQuality = durationQuality(best.durationMs, move.gesture.targetDurationMs, 0.8);
    note = timingQuality > 0.7 ? 'Long, straight line.' : 'Line drifted off the beam.';
  }

  if (move.gesture.secondary === 'tap' && capture.tapCount > 0 && timingQuality < 0.78) {
    timingQuality = Math.max(timingQuality, 0.78);
  }

  const traceQuality = pathQuality * 0.68 + timingQuality * 0.32;
  return { pathQuality, timingQuality, traceQuality, note };
}

export function samplePath(points: Point[], count = SAMPLE_COUNT): Point[] {
  return resample(points, count);
}
