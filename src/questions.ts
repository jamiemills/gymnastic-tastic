import { AGE_BAND_BY_ID, APPARATUS_ORDER, QUESTION_MODE_BY_ID, TIER_ORDER, variantForTier } from './data.ts';
import { SPELLING_WORDS } from './spelling.ts';
import type { AgeBand, ApparatusId, MoveVariant, Question, QuestionMode, QuestionTier, QuestionType } from './types.ts';

export interface MeetQuestion {
  apparatus: ApparatusId;
  tier: QuestionTier;
  variant: MoveVariant;
  question: Question;
}

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function uniqueChoices(answer: number, extras: number[], rng: Rng): number[] {
  const values = [answer];
  for (const extra of shuffle(extras, rng)) {
    if (Number.isInteger(extra) && extra >= 0 && !values.includes(extra) && values.length < 3) {
      values.push(extra);
    }
  }
  let offset = 1;
  while (values.length < 3) {
    const next = answer + (values.length % 2 === 0 ? offset : -offset);
    if (next >= 0 && !values.includes(next)) values.push(next);
    offset += 1;
  }
  return shuffle(values, rng);
}

function mathRound(rng: Rng, difficulty: number): Question {
  const level = Math.max(1, Math.min(5, difficulty));
  let prompt = '';
  let answer = 0;
  let extras: number[] = [];

  if (level <= 1) {
    if (rng() < 0.55) {
      const a = randInt(rng, 2, 9);
      const b = randInt(rng, 2, 9);
      answer = a + b;
      prompt = `${a} + ${b} = ?`;
      extras = [answer + 1, answer - 1, a, b];
    } else {
      const a = randInt(rng, 4, 12);
      const b = randInt(rng, 1, a - 1);
      answer = a - b;
      prompt = `${a} − ${b} = ?`;
      extras = [answer + 1, answer - 1, a + b, a];
    }
  } else if (level <= 2) {
    if (rng() < 0.5) {
      const a = randInt(rng, 6, 19);
      const b = randInt(rng, 3, 14);
      answer = a + b;
      prompt = `${a} + ${b} = ?`;
      extras = [answer + 1, answer - 1, answer + 10, b];
    } else {
      const a = randInt(rng, 12, 28);
      const b = randInt(rng, 3, a - 1);
      answer = a - b;
      prompt = `${a} − ${b} = ?`;
      extras = [answer + 1, answer - 1, answer + 2, b];
    }
  } else if (level <= 3) {
    const kind = rng();
    if (kind < 0.34) {
      const a = randInt(rng, 8, 26);
      const b = randInt(rng, 4, 19);
      answer = a + b;
      prompt = `${a} + ${b} = ?`;
      extras = [answer + 10, answer - 10, answer + 1, answer - 1];
    } else if (kind < 0.67) {
      const a = randInt(rng, 15, 40);
      const b = randInt(rng, 4, a - 1);
      answer = a - b;
      prompt = `${a} − ${b} = ?`;
      extras = [answer + 2, answer - 2, answer + 10, b];
    } else {
      const a = randInt(rng, 2, 6);
      const b = randInt(rng, 2, 6);
      answer = a * b;
      prompt = `${a} × ${b} = ?`;
      extras = [answer + a, answer - a, answer + 1, a + b];
    }
  } else if (level <= 4) {
    const kind = rng();
    if (kind < 0.42) {
      const a = randInt(rng, 3, 9);
      const b = randInt(rng, 3, 9);
      answer = a * b;
      prompt = `${a} × ${b} = ?`;
      extras = [answer + a, answer - a, answer + b, answer - b];
    } else if (kind < 0.75) {
      const a = randInt(rng, 3, 12);
      const b = randInt(rng, 2, 9);
      answer = a;
      prompt = `? × ${b} = ${a * b}`;
      extras = [answer + 1, answer - 1, answer + 2, b];
    } else {
      const b = randInt(rng, 3, 8);
      const answerValue = randInt(rng, 3, 9);
      const a = answerValue * b;
      answer = answerValue;
      prompt = `${a} ÷ ${b} = ?`;
      extras = [answer + 1, answer - 1, answer + 2, b];
    }
  } else {
    const kind = rng();
    if (kind < 0.45) {
      const a = randInt(rng, 4, 9);
      const b = randInt(rng, 4, 9);
      answer = a * b;
      prompt = `${a} × ${b} = ?`;
      extras = [answer + a, answer - a, answer + b, answer - 1];
    } else if (kind < 0.75) {
      const b = randInt(rng, 4, 9);
      const answerValue = randInt(rng, 4, 11);
      const a = answerValue * b;
      answer = answerValue;
      prompt = `${a} ÷ ${b} = ?`;
      extras = [answer + 1, answer - 1, answer + 2, b];
    } else {
      const a = randInt(rng, 3, 12);
      const b = randInt(rng, 3, 12);
      answer = b;
      prompt = `${a} + ? = ${a + b}`;
      extras = [answer + 1, answer - 1, answer + 3, a];
    }
  }

  const choices = uniqueChoices(answer, extras, rng).map(String);
  return {
    id: `math-${level}-${Math.floor(rng() * 1_000_000)}`,
    type: 'math',
    tier: 'easy',
    prompt,
    speech: prompt.replace(/×/g, 'times').replace(/÷/g, 'divided by').replace(/−/g, 'minus').replace(/\?/g, 'what'),
    choices,
    answer: String(answer),
    difficulty: level,
    hint: 'Work it out, then tap the answer.',
  };
}

function spellingCandidates(difficulty: number): typeof SPELLING_WORDS {
  const exact = SPELLING_WORDS.filter((entry) => entry.difficulty === difficulty);
  if (exact.length >= 3) return exact;
  return SPELLING_WORDS.filter((entry) => Math.abs(entry.difficulty - difficulty) <= 1);
}

function spellingRound(rng: Rng, difficulty: number, used: Set<string>): Question {
  const pool = spellingCandidates(difficulty).filter((entry) => !used.has(entry.word));
  const fallback = SPELLING_WORDS.filter((entry) => !used.has(entry.word));
  const candidates = pool.length > 0 ? pool : fallback;
  const entry = candidates[Math.floor(rng() * candidates.length)] ?? SPELLING_WORDS[0];
  used.add(entry.word);
  const wrong = entry.wrong.filter((value) => value !== entry.word);
  const choices = shuffle([entry.word, ...wrong.slice(0, 2)], rng);
  return {
    id: `spell-${entry.word}-${Math.floor(rng() * 1_000_000)}`,
    type: 'spelling',
    tier: 'easy',
    prompt: entry.clue,
    speech: entry.clue.replace('___', 'blank'),
    choices,
    answer: entry.word,
    difficulty: entry.difficulty,
    hint: 'Tap the correct spelling.',
  };
}

function questionTypeFor(mode: QuestionMode, apparatus: ApparatusId, tier: QuestionTier): QuestionType {
  if (mode === 'math') return 'math';
  if (mode === 'spelling') return 'spelling';
  const spellingSlots: Record<ApparatusId, Record<QuestionTier, boolean>> = {
    floor: { easy: true, medium: true, hard: false },
    beam: { easy: false, medium: true, hard: true },
    vault: { easy: true, medium: false, hard: true },
    'high-bar': { easy: false, medium: true, hard: false },
    trampoline: { easy: true, medium: false, hard: true },
  };
  return spellingSlots[apparatus][tier] ? 'spelling' : 'math';
}

function withTier(question: Question, tier: QuestionTier): Question {
  return { ...question, tier, id: `${tier}-${question.id}` };
}

export function buildMeetQuestions(ageBand: AgeBand, mode: QuestionMode, seed = Date.now()): MeetQuestion[] {
  const band = AGE_BAND_BY_ID.get(ageBand);
  const modeDef = QUESTION_MODE_BY_ID.get(mode);
  if (!band || !modeDef) throw new Error('Unknown age band or question mode');
  const rng = mulberry32(seed);
  const usedSpelling = new Set<string>();
  const questions: MeetQuestion[] = [];

  for (const apparatus of APPARATUS_ORDER) {
    for (let index = 0; index < TIER_ORDER.length; index += 1) {
      const tier = TIER_ORDER[index];
      const type = questionTypeFor(mode, apparatus, tier);
      const offset = index;
      if (type === 'spelling') {
        const difficulty = Math.max(1, Math.min(5, band.spellingBase + offset));
        questions.push({
          apparatus,
          tier,
          variant: variantForTier(tier),
          question: withTier(spellingRound(rng, difficulty, usedSpelling), tier),
        });
      } else {
        const difficulty = Math.max(1, Math.min(5, band.mathBase + offset));
        questions.push({
          apparatus,
          tier,
          variant: variantForTier(tier),
          question: withTier(mathRound(rng, difficulty), tier),
        });
      }
    }
  }

  return questions;
}

export function checkAnswer(question: Question, choice: string): boolean {
  return choice === question.answer;
}

export function createQuestionEngine(seed = Date.now()) {
  const rng = mulberry32(seed);
  return {
    mathRound: (difficulty: number) => mathRound(rng, difficulty),
    spellingRound: (difficulty: number, used = new Set<string>()) => spellingRound(rng, difficulty, used),
    buildMeetQuestions: (ageBand: AgeBand, mode: QuestionMode) => buildMeetQuestions(ageBand, mode, seed),
  };
}
