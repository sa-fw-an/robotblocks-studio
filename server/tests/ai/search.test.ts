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

test.each([
  ['Japanese', 'テンポを設定', '曲の速さを変えます。', 'カメの速さはどう変えますか'],
  ['Chinese', '设置节拍', '改变音乐的速度。', '请问怎么让速度变快'],
  ['Thai', 'ตั้งจังหวะ', 'เปลี่ยนความเร็วของเพลง', 'อยากให้เพลงเล่นเร็วขึ้น'],
])('a %s question, with no spaces in it, finds the block', (_language, title, text, question) => {
  const tempo = { title, text };

  expect(findBest([...ITEMS, tempo], question, 1)).toEqual([tempo]);
});

test('what the question names comes first', () => {
  expect(findBest(ITEMS, 'what does repeat do', 4)[0]).toBe(REPEAT);
});

test('a rare word of the question counts more than one most items have', () => {
  const items = ['notes', 'notes', 'notes echo'].map((text) => ({ title: 'x', text }));

  expect(findBest(items, 'notes echo', 3)[0]?.text).toBe('notes echo');
  expect(findBest([...items, { title: 'x', text: 'echo' }], 'notes echo', 4)[1]?.text).toBe('echo');
});

test('a question that matches nothing finds nothing', () => {
  expect(findBest(ITEMS, 'zebra', 4)).toEqual([]);
});
