import { expect, test } from 'vitest';
import { findBest } from '../../ai/search.ts';
import { questionWords, searchWords } from '../../ai/search-words.ts';

const REPEAT = { title: 'repeat', text: 'Runs the blocks inside it this many times.' };
const TEMPO = { title: 'set tempo', text: 'How fast this turtle plays. speed, bpm, faster' };
const VOLUME = { title: 'set volume', text: 'The notes inside play at this volume.' };
const DRUMS = { title: 'Drum machine', text: 'A drum beat that repeats.' };
const ITEMS = [REPEAT, TEMPO, VOLUME, DRUMS];

test('question words leave out words like how and do, and keep letters with marks', () => {
  expect(searchWords('How do I make it play más rápido?')).toEqual(['play', 'más', 'rápido']);
});

test("a learner's word for speed finds the tempo block by its search words", () => {
  expect(findBest(ITEMS, 'make it faster', 1)).toEqual([TEMPO]);
});

test('the same question in Spanish or Hindi finds the tempo block', () => {
  expect(findBest(ITEMS, 'más rápido', 1)).toEqual([TEMPO]);
  expect(findBest(ITEMS, 'तेज़', 1)).toEqual([TEMPO]);
  expect(questionWords('rápido')).toContain('tempo');
});

test('what the question names comes first', () => {
  expect(findBest(ITEMS, 'what does repeat do', 4)[0]).toBe(REPEAT);
});

test('a question that matches nothing finds nothing', () => {
  expect(findBest(ITEMS, 'zebra', 4)).toEqual([]);
});
