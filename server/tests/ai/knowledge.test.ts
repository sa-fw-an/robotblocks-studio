import { expect, test } from 'vitest';
import type { KnowledgeDocument } from '../../ai/knowledge.ts';
import { loadKnowledge, makeKnowledge, writeReference } from '../../ai/knowledge.ts';
import { questionWords, searchWords } from '../../ai/search-words.ts';

const DOCUMENTS: KnowledgeDocument[] = [
  {
    id: 'block:logic.repeat',
    kind: 'block',
    title: 'repeat',
    text: 'Runs the blocks inside it this many times.',
  },
  {
    id: 'block:music.set-tempo',
    kind: 'block',
    title: 'set tempo',
    text: 'Sets how fast this turtle plays, in beats per minute.',
  },
  {
    id: 'block:music.set-volume',
    kind: 'block',
    title: 'set volume',
    text: 'The notes inside play at this volume.',
  },
  {
    id: 'example:drums.json',
    kind: 'example',
    title: 'Drum machine',
    text: 'Example project: a drum beat that repeats.',
  },
];

const knowledge = makeKnowledge(DOCUMENTS);

function titles(found: readonly KnowledgeDocument[]): string[] {
  return found.map((document) => document.title);
}

test('question words leave out words like how and do, and keep letters with marks', () => {
  expect(searchWords('How do I make it play más rápido?')).toEqual(['play', 'más', 'rápido']);
});

test("a learner's word for speed finds the tempo block", () => {
  expect(questionWords('faster')).toContain('tempo');
  expect(titles(knowledge.search('make it faster', 1))).toEqual(['set tempo']);
});

test('the same question in Spanish or Hindi finds the tempo block', () => {
  expect(titles(knowledge.search('más rápido', 1))).toEqual(['set tempo']);
  expect(titles(knowledge.search('तेज़', 1))).toEqual(['set tempo']);
});

test('a block named in the question comes first, and the kinds asked for are the only ones found', () => {
  expect(titles(knowledge.search('what does repeat do', 4))[0]).toBe('repeat');
  expect(titles(knowledge.search('drum beat repeats', 4, ['example']))).toEqual(['Drum machine']);
});

test('a question that matches nothing finds nothing, and a block card is found by its full name', () => {
  expect(knowledge.search('zebra', 4)).toEqual([]);
  expect(knowledge.block('music.set-volume')?.title).toBe('set volume');
});

test('documents are quoted numbered, each with its title and kind', () => {
  expect(writeReference(DOCUMENTS.slice(0, 1))).toBe(
    '[1] repeat (block)\nRuns the blocks inside it this many times.',
  );
});

test("the app's own knowledge finds the app's note block for a question about notes", () => {
  const found = loadKnowledge().search('how do I play a note', 3, ['block']);

  expect(found.map((document) => document.id)).toContain('block:music.note');
});

test("the app's own knowledge tells what a tool without blocks is for", () => {
  const found = loadKnowledge().search('how do I make my song swing', 3, ['plugin']);

  expect(found.map((document) => document.id)).toContain('plugin:groove');
});
