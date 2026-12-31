import { expect, test } from 'vitest';
import { findCommentProblems } from '../check-comments.ts';

function messagesFor(fileText: string): string[] {
  return findCommentProblems(fileText).map((problem) => problem.message);
}

test.each([
  '// Same time → lower turn first.\nrun();',
  '// TODO https://github.com/a/b/issues/12',
  '*run(ctx) {\n*walk(ctx) {\n*jump(ctx) {',
])('%j is fine', (fileText) => {
  expect(messagesFor(fileText)).toEqual([]);
});

test.each([
  ['// one\n// two\n// three\nrun();', 'a comment is longer than 2 lines'],
  ['/**\n * Plays a sound.\n */\nplay();', 'a comment is longer than 2 lines'],
  ['// ===== Scheduler =====', 'banner comments are not allowed'],
  ['// const tempo = 90;', 'commented-out code: delete it, git remembers'],
  ['// TODO make this faster', 'a TODO needs an issue link'],
])('%j is caught', (fileText, problem) => {
  expect(messagesFor(fileText)).toEqual([problem]);
});
