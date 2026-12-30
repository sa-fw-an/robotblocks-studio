import { applyAndShow } from '@rbs/plugin-api';
import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { CodeProblem } from './code-reader';
import { codeShapesOf } from './code-shapes';
import { replaceStacksStep } from './code-step';
import { readCode } from './read-code';

// A replacer function puts the text in as it is: a `$&` typed in the code stays `$&`.
/** The words for a problem the reader found, with its line and the marks it names. */
export function problemWords(api: PluginApi, problem: CodeProblem): string {
  let words = api.text.find(problem.key).replace('{line}', () => String(problem.line));
  for (const [mark, text] of Object.entries(problem.marks)) {
    words = words.replace(`{${mark}}`, () => text);
  }
  return words;
}

/** A problem in the code, said in words, and the line it is on, counted from 1. */
export type LineProblem = { words: string; line: number };

function lineProblem(api: PluginApi, problem: CodeProblem): LineProblem {
  return { words: problemWords(api, problem), line: problem.line };
}

/** The code's first problem, as Make blocks would show it, or undefined when it reads cleanly. */
export function findCodeProblem(api: PluginApi, text: string): LineProblem | undefined {
  const read = readCode(text, codeShapesOf(api.blocks));
  return 'problem' in read ? lineProblem(api, read.problem) : undefined;
}

/** Reads the code and swaps the project's stacks for its blocks in one undoable step. A problem changes nothing and is given back. */
export function makeBlocksFromCode(
  api: PluginApi,
  text: string,
  writtenTops: readonly BlockId[],
): LineProblem | undefined {
  const read = readCode(text, codeShapesOf(api.blocks));
  if ('problem' in read) return lineProblem(api, read.problem);
  const project = api.program.read();
  applyAndShow(api, replaceStacksStep(project, read.stacks, writtenTops, 'code.steps.makeBlocks'));
  api.announce('madeBlocks');
  return undefined;
}
