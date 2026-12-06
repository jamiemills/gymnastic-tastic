import type { AgeBand, ApparatusId, QuestionMode } from '../src/types.ts';

export const APPARATUS_IDS: ApparatusId[] = ['floor', 'beam', 'vault', 'high-bar', 'trampoline'];
export const AGE_BANDS = new Set<AgeBand>(['8-10', '11-13', '13+']);
export const QUESTION_MODES = new Set<QuestionMode>(['both', 'math', 'spelling']);

const BLOCKED_WORDS = [
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'dick',
  'piss',
  'wanker',
  'bastard',
];

const MAX_APPARATUS_SCORE = 13.8;
const MIN_DURATION = 45_000;
const MAX_DURATION = 1_800_000;
const MAX_POINTS = 30_000;
const STAR_TWO = 50;
const STAR_THREE = 60;

function graphemes(value: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(value), (item) => item.segment);
  }
  return Array.from(value);
}

export function cleanName(value: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof value !== 'string') return { ok: false, error: 'name required' };
  let name = value
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, ' ');
  name = name.replace(/\s+/g, ' ').trim();
  const length = graphemes(name).length;
  if (length < 2 || length > 24) {
    return { ok: false, error: 'name must be 2-24 characters' };
  }
  if (!/^[\p{L}\p{N}\p{M} '#_-]+$/u.test(name)) {
    return { ok: false, error: 'name contains unsupported characters' };
  }
  if (/https?:|www\.|@|\.com|\.net|\.org/i.test(name)) {
    return { ok: false, error: 'links and emails are not allowed' };
  }
  const lowered = name.toLowerCase().replace(/[^a-z]/g, '');
  for (const word of BLOCKED_WORDS) {
    if (lowered.includes(word)) {
      return { ok: false, error: 'name is not allowed' };
    }
  }
  return { ok: true, value: name };
}

function numberInRange(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return Math.round(value * 10) / 10;
}

function starsFor(total: number): number {
  if (total >= STAR_THREE) return 3;
  if (total >= STAR_TWO) return 2;
  return 1;
}

export interface ValidatedScore {
  name: string;
  ageBand: AgeBand;
  questionMode: QuestionMode;
  apparatusScores: Record<ApparatusId, number>;
  totalScore: number;
  stars: number;
  points: number;
  durationMs: number;
  clientId: string;
}

export function validateScore(payload: unknown): { ok: true; value: ValidatedScore } | { ok: false; error: string } {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'invalid score' };
  }
  const record = payload as Record<string, unknown>;
  const name = cleanName(record.name);
  if (!name.ok) return name;

  if (typeof record.ageBand !== 'string' || !AGE_BANDS.has(record.ageBand as AgeBand)) {
    return { ok: false, error: 'unknown age band' };
  }
  if (typeof record.questionMode !== 'string' || !QUESTION_MODES.has(record.questionMode as QuestionMode)) {
    return { ok: false, error: 'unknown question mode' };
  }
  if (!record.apparatusScores || typeof record.apparatusScores !== 'object' || Array.isArray(record.apparatusScores)) {
    return { ok: false, error: 'apparatus scores required' };
  }

  const rawScores = record.apparatusScores as Record<string, unknown>;
  const apparatusScores = {
    floor: 0,
    beam: 0,
    vault: 0,
    'high-bar': 0,
    trampoline: 0,
  } satisfies Record<ApparatusId, number>;

  for (const id of APPARATUS_IDS) {
    const score = numberInRange(rawScores[id], 0, MAX_APPARATUS_SCORE);
    if (score === null) {
      return { ok: false, error: `invalid ${id} score` };
    }
    apparatusScores[id] = score;
  }

  const totalScore = Math.round(
    (apparatusScores.floor +
      apparatusScores.beam +
      apparatusScores.vault +
      apparatusScores['high-bar'] +
      apparatusScores.trampoline) *
      10,
  ) / 10;

  if (record.totalScore !== undefined && typeof record.totalScore === 'number') {
    if (Math.abs(record.totalScore - totalScore) > 0.15) {
      return { ok: false, error: 'total score does not match apparatus scores' };
    }
  }

  const points = numberInRange(record.points, 0, MAX_POINTS);
  if (points === null || !Number.isInteger(points)) {
    return { ok: false, error: 'points out of range' };
  }
  const durationMs = numberInRange(record.durationMs, MIN_DURATION, MAX_DURATION);
  if (durationMs === null) {
    return { ok: false, error: 'duration out of range' };
  }
  if (totalScore > 0 && durationMs < totalScore * 500) {
    return { ok: false, error: 'meet times are not plausible' };
  }

  let clientId = '';
  if (typeof record.clientId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(record.clientId)) {
    clientId = record.clientId;
  }

  return {
    ok: true,
    value: {
      name: name.value,
      ageBand: record.ageBand as AgeBand,
      questionMode: record.questionMode as QuestionMode,
      apparatusScores,
      totalScore,
      stars: starsFor(totalScore),
      points,
      durationMs,
      clientId,
    },
  };
}
