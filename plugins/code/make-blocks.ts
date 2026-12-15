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

/** The words for the code's first problem, as Make blocks would show them, or undefined when it reads cleanly. */
export function findCodeProblem(api: PluginApi, text: string): string | undefined {
  const read = readCode(text, codeShapesOf(api.blocks));
  return 'problem' in read ? problemWords(api, read.problem) : undefined;
}

/** Reads the code and swaps the project's stacks for its blocks in one undoable step. A problem changes nothing and gives its words. */
export function makeBlocksFromCode(
  api: PluginApi,
  text: string,
  writtenTops: readonly BlockId[],
): string | undefined {
  const read = readCode(text, codeShapesOf(api.blocks));
  if ('problem' in read) return problemWords(api, read.problem);
  const project = api.program.read();
  api.program.apply(replaceStacksStep(project, read.stacks, writtenTops, 'code.steps.makeBlocks'));
  api.announce('madeBlocks');
  return undefined;
}
