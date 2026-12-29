import type { Project } from '@rbs/plugin-api';
import type { PlayedProject } from './play-project';

/** One of Ask's modes that can change or explain the project. */
type CheckedMode = 'builder' | 'helper';

/** What came of one ask, as it is saved, so checks can judge it again without asking again. */
export type Outcome = {
  words: string;
  // The app's own actions that ran, by name, like `tool.phrase-maker.grid`, with `stop` and `play`.
  actions: string[];
  before: Project;
  after: Project;
  // The program's problem after the last try, in the app's words.
  problem?: string;
  code?: string;
};

/** An outcome with both projects played, so a check can look at what is heard and drawn. */
export type JudgedOutcome = Pick<Outcome, 'words' | 'actions'> & {
  before: PlayedProject;
  after: PlayedProject;
};

/** Looks at one thing in an outcome: says what is wrong in one line, or nothing when it is right. */
export type Check = (outcome: JudgedOutcome) => string | undefined;

/** The project open when someone asks: the app's first blocks when left out, an example project's file, or a program in the code language. */
type OpenProject = { example: string } | { code: string };

/** One thing someone asks, and what must be true after it. */
export type Ask = {
  words: string;
  mode?: CheckedMode;
  open?: OpenProject;
  // A program that took the open project's place just before, so there is a change to undo.
  changedTo?: string;
  checks: readonly Check[];
};

/** Asks of one kind, which get one line in the score. */
export type AskGroup = { name: string; asks: readonly Ask[] };
