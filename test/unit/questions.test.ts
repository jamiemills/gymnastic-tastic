import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildMeetQuestions } from '../../src/questions.ts';
import { APPARATUS_ORDER, TIER_ORDER } from '../../src/data.ts';

test('both mode builds 15 questions with the right split and one per tier', () => {
  const questions = buildMeetQuestions('11-13', 'both', 42);
  assert.equal(questions.length, 15);
  assert.equal(questions.filter((entry) => entry.question.type === 'spelling').length, 9);
  assert.equal(questions.filter((entry) => entry.question.type === 'math').length, 6);
  for (const apparatus of APPARATUS_ORDER) {
    const forApparatus = questions.filter((entry) => entry.apparatus === apparatus);
    assert.deepEqual(forApparatus.map((entry) => entry.tier), TIER_ORDER);
  }
});

test('maths and spelling modes build the right number of questions', () => {
  const maths = buildMeetQuestions('8-10', 'math', 7);
  const spelling = buildMeetQuestions('13+', 'spelling', 8);
  assert.equal(maths.filter((entry) => entry.question.type === 'math').length, 15);
  assert.equal(spelling.filter((entry) => entry.question.type === 'spelling').length, 15);
});

test('every question has three unique choices containing the answer', () => {
  for (const band of ['8-10', '11-13', '13+'] as const) {
    for (const mode of ['both', 'math', 'spelling'] as const) {
      const questions = buildMeetQuestions(band, mode, 1234);
      for (const { question } of questions) {
        assert.equal(question.choices.length, 3);
        assert.equal(new Set(question.choices).size, 3);
        assert.ok(question.choices.includes(question.answer), question.prompt);
      }
    }
  }
});

test('difficulty rises with tier inside one age band', () => {
  const questions = buildMeetQuestions('11-13', 'math', 99);
  for (const apparatus of APPARATUS_ORDER) {
    const forApparatus = questions.filter((entry) => entry.apparatus === apparatus);
    assert.ok(forApparatus[0].question.difficulty <= forApparatus[1].question.difficulty);
    assert.ok(forApparatus[1].question.difficulty <= forApparatus[2].question.difficulty);
  }
});

test('hard tier selects the hard move variant', () => {
  const questions = buildMeetQuestions('13+', 'both', 5);
  for (const entry of questions) {
    assert.equal(entry.variant, entry.tier === 'hard' ? 'hard' : 'easy');
  }
});
