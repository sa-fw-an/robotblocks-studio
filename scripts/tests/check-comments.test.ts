import { expect, test } from 'vitest';
import { findCommentProblems } from '../check-comments.ts';

function messagesFor(fileText: string): string[] {
  return findCommentProblems(fileText).map((problem) => problem.message);
}

test('a one-line why comment is fine', () => {
  expect(messagesFor('// Same time → lower turn first (06 §8).\nrun();')).toEqual([]);
});

test('a comment of three lines in a row is too long', () => {
  expect(messagesFor('// one\n// two\n// three\nrun();')).toEqual([
    'a comment is longer than 2 lines',
  ]);
});

test('a doc block split over three lines is too long', () => {
  expect(messagesFor('/**\n * Plays a sound.\n */\nplay();')).toEqual([
    'a comment is longer than 2 lines',
  ]);
});

test('a banner comment is caught', () => {
  expect(messagesFor('// ===== Scheduler =====')).toEqual(['banner comments are not allowed']);
});

test('commented-out code is caught', () => {
  expect(messagesFor('// const tempo = 90;')).toEqual([
    'commented-out code: delete it, git remembers',
  ]);
});

test('a TODO without an issue link is caught', () => {
  expect(messagesFor('// TODO make this faster')).toEqual(['a TODO needs an issue link']);
});

test('a TODO with an issue link is fine', () => {
  expect(messagesFor('// TODO https://github.com/a/b/issues/12')).toEqual([]);
});

test('a generator method is not mistaken for a comment', () => {
  expect(messagesFor('*run(ctx) {\n*walk(ctx) {\n*jump(ctx) {')).toEqual([]);
});
