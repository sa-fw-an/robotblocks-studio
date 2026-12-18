import type { BlockId, PluginApi, Project } from '@rbs/plugin-api';
import { codeShapesOf } from './code-shapes';
import { makeCodeProject } from './code-step';
import { problemWords } from './make-blocks';
import type { LineProblem } from './make-blocks';
import { readCode } from './read-code';

/** The code made into a project of its own to run, and the code line of each block in it. */
export type CodeRun = { project: Project; lines: Map<BlockId, number> };

/** Reads the code into a project to run without changing the real one, or gives its first problem. */
export function makeCodeRun(api: PluginApi, text: string): CodeRun | { problem: LineProblem } {
  const read = readCode(text, codeShapesOf(api.blocks));
  if ('problem' in read) {
    return { problem: { words: problemWords(api, read.problem), line: read.problem.line } };
  }
  return makeCodeProject(api.program.read(), read.stacks);
}

/** The blocks to pause at: those that start on a line with a breakpoint. */
export function pauseBlocks(run: CodeRun, breakpoints: ReadonlySet<number>): BlockId[] {
  return [...run.lines].filter(([, line]) => breakpoints.has(line)).map(([block]) => block);
}
