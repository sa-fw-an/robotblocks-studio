import { expect, test } from 'vitest';
import { isCarriedLineUsable, readModelTurn, turnProblem } from '../../ai/reflect-guard.ts';

const TURN = {
  text: 'What does a player do first?',
  isOpen: true,
  asksAboutPeople: false,
  engagement: 'engaged',
  learnerWantsStop: false,
  learnerWantsMore: false,
  flagOwnTurn: false,
};

test('a plain question passes, with or without a question mark', () => {
  expect(turnProblem('What took longest?')).toBeUndefined();
  expect(turnProblem('Tell me about the red part')).toBeUndefined();
});

test('nothing to say, or no letters at all, is caught', () => {
  expect(turnProblem('   ')).toBe('empty');
  expect(turnProblem('?!? 123')).toBe('no words');
});

test('a lecture never reaches a learner: 200 characters pass, one more does not', () => {
  expect(turnProblem('a'.repeat(200))).toBeUndefined();
  expect(turnProblem('a'.repeat(201))).toBe('too long');
});

test('every kind of line break is caught', () => {
  for (const lineBreak of ['\n', '\r', '\v', '\f', '\u001c', '\u0085', '\u2028', '\u2029']) {
    expect(turnProblem(`What?${lineBreak}Why?`)).toBe('more than one line');
  }
});

test('the check reads no words, so any language passes', () => {
  expect(turnProblem('¿Qué parte tardó más?')).toBeUndefined();
  expect(turnProblem('どの部分がいちばん時間がかかった？')).toBeUndefined();
});

test('a line saved from last time is skipped only when blank or holding control characters', () => {
  expect(isCarriedLineUsable('make the drums louder')).toBe(true);
  expect(isCarriedLineUsable('add\u3000a bass')).toBe(true);
  expect(isCarriedLineUsable('  ')).toBe(false);
  expect(isCarriedLineUsable('a\u007fb')).toBe(false);
  expect(isCarriedLineUsable('one\ntwo')).toBe(false);
});

test("the model's reply is read when it is exactly the agreed object, even in a code fence", () => {
  expect(readModelTurn(JSON.stringify(TURN))).toEqual(TURN);
  expect(readModelTurn(`\`\`\`json\n${JSON.stringify(TURN)}\n\`\`\``)).toEqual(TURN);
});

test('a reply with a field missing, an extra field, a wrong type or an unknown read is refused', () => {
  const missing = Object.fromEntries(
    Object.entries(TURN).filter(([name]) => name !== 'flagOwnTurn'),
  );

  expect(readModelTurn(JSON.stringify(missing))).toBeUndefined();
  expect(readModelTurn(JSON.stringify({ ...TURN, mood: 'happy' }))).toBeUndefined();
  expect(readModelTurn(JSON.stringify({ ...TURN, isOpen: 'yes' }))).toBeUndefined();
  expect(readModelTurn(JSON.stringify({ ...TURN, engagement: 'bored' }))).toBeUndefined();
  expect(readModelTurn(JSON.stringify({ ...TURN, text: ' ' }))).toBeUndefined();
  expect(readModelTurn('What does a player do first?')).toBeUndefined();
});
