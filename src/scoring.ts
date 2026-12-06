import {
  APPARATUS_ORDER,
  SCORING,
  clamp,
  round,
  starsFor,
} from './data.ts';
import type {
  AgeBand,
  ApparatusId,
  ApparatusResult,
  AttemptResult,
  LandingKind,
  MeetResult,
  MoveDef,
  QuestionMode,
} from './types.ts';

export function landingFor(quality: number): LandingKind {
  if (quality >= 0.86) return 'stuck';
  if (quality >= 0.5) return 'step';
  return 'hand-touch';
}

export function evaluateAttempt(
  move: MoveDef,
  correct: boolean,
  pathQuality: number,
  timingQuality: number,
  note = '',
): AttemptResult {
  if (!correct) {
    const points = 100 + Math.round(move.difficulty * 25);
    return {
      correct: false,
      moveId: move.id,
      execution: 0,
      difficulty: move.difficulty,
      judgesScore: 0,
      landing: 'style-only',
      points,
      pathQuality: 0,
      timingQuality: 0,
      note: 'Style points only — no judges score.',
    };
  }

  const quality = clamp(pathQuality * 0.68 + timingQuality * 0.32, 0, 1);
  const landing = landingFor(quality);
  const execution = round(
    clamp(5 + pathQuality * 2.5 + timingQuality * 2.5 - SCORING.landingDeduction[landing], SCORING.minExecution, SCORING.maxExecution),
    1,
  );
  const judgesScore = round(execution + move.difficulty, 1);
  const points =
    Math.round(execution * 100) +
    Math.round(move.difficulty * 50) +
    SCORING.landingBonus[landing];
  return {
    correct: true,
    moveId: move.id,
    execution,
    difficulty: move.difficulty,
    judgesScore,
    landing,
    points,
    pathQuality: round(pathQuality, 2),
    timingQuality: round(timingQuality, 2),
    note,
  };
}

export function bestAttempt(attempts: AttemptResult[]): AttemptResult | null {
  let best: AttemptResult | null = null;
  for (const attempt of attempts) {
    if (!best || attempt.judgesScore > best.judgesScore) best = attempt;
  }
  return best;
}

export function buildApparatusResult(apparatus: ApparatusId, attempts: AttemptResult[]): ApparatusResult {
  return { apparatus, attempts, best: bestAttempt(attempts) };
}

export function buildMeetResult(
  ageBand: AgeBand,
  questionMode: QuestionMode,
  apparatus: ApparatusResult[],
  durationMs: number,
): MeetResult {
  const ordered = APPARATUS_ORDER.map((id) => apparatus.find((entry) => entry.apparatus === id))
    .filter((entry): entry is ApparatusResult => Boolean(entry));
  const totalScore = round(
    ordered.reduce((sum, entry) => sum + (entry.best?.judgesScore ?? 0), 0),
    1,
  );
  const points = ordered.reduce(
    (sum, entry) => sum + entry.attempts.reduce((attemptSum, attempt) => attemptSum + attempt.points, 0),
    0,
  );
  return {
    ageBand,
    questionMode,
    apparatus: ordered,
    totalScore,
    stars: starsFor(totalScore),
    points,
    durationMs,
  };
}

export function apparatusScores(result: MeetResult): Record<ApparatusId, number> {
  const scores = {
    floor: 0,
    beam: 0,
    vault: 0,
    'high-bar': 0,
    trampoline: 0,
  } satisfies Record<ApparatusId, number>;
  for (const entry of result.apparatus) {
    scores[entry.apparatus] = entry.best?.judgesScore ?? 0;
  }
  return scores;
}

export function formatScore(value: number): string {
  return value.toFixed(1);
}

export function formatPoints(value: number): string {
  return Math.round(value).toLocaleString('en-AU');
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function landingLabel(landing: LandingKind): string {
  switch (landing) {
    case 'stuck':
      return 'Stuck landing';
    case 'step':
      return 'Small step';
    case 'hand-touch':
      return 'Hand touch';
    default:
      return 'Style only';
  }
}

export function attemptGrade(attempt: AttemptResult | null): string {
  if (!attempt) return '—';
  if (!attempt.correct) return 'STYLE';
  if (attempt.judgesScore >= 12.5) return 'ELITE';
  if (attempt.judgesScore >= 11) return 'GREAT';
  if (attempt.judgesScore >= 9.5) return 'SOLID';
  return 'GOOD';
}
