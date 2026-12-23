import type { Project } from '@rbs/plugin-api';

/** How code goes into the project: in place of every stack, or beside them. */
export type PutWay = 'replace' | 'add';

/** The `code` service: the code language, for a plugin that writes programs, like the AI tools. */
export type CodeService = {
  /** Every block the code knows, one example a line with its slots' names, grouped by plugin: a guide for an AI model. */
  guide(): string;
  /** The open project's stacks written as code, as the Code tool shows them. */
  write(): string;
  /** The words for the code's first problem, with its line, as Make blocks says it; undefined when it reads cleanly. */
  findProblem(code: string): string | undefined;
  /** The project as it would be with the code's blocks put in this way, to try in a run before `put`; undefined when the code can't be read. */
  tryOut(code: string, way: PutWay): Project | undefined;
  /** Puts the code's blocks in the project in one edit step, in place of every stack or beside them. Gives the problem's words, or undefined once done. */
  put(code: string, way: PutWay): string | undefined;
};
