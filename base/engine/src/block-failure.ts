import type { PlainObject } from '@rbs/plugin-api';
import type { EngineState } from './engine-state';

/** The engine's own error codes, for errors no plugin raises. The App has their words (06 §13). */
export const ENGINE_FAILURE_CODES = [
  'tooDeep',
  'tooManyThreads',
  'missingPlugin',
  'pluginBug',
  'needsNumber',
  'needsText',
  'needsYesNo',
  'tooSmall',
  'tooBig',
  'needsWhole',
  'notAllowed',
  'empty',
  'runningBlock',
  'tooManyEdits',
] as const;

/** One of the engine's own error codes. */
export type EngineFailureCode = (typeof ENGINE_FAILURE_CODES)[number];

// A kind error from a block. The code picks the words from the text files (06 §13).
export class BlockFailure extends Error {
  readonly code: string;
  readonly params: PlainObject;

  constructor(code: string, params: PlainObject = {}) {
    super(`A block failed with the code "${code}"`);
    this.code = code;
    this.params = params;
  }
}

// The same error from the same block shows once, with a count (06 §12).
export function countFailure(state: EngineState, block: string, code: string): number {
  const key = `${block} ${code}`;
  const count = (state.failureCounts.get(key) ?? 0) + 1;
  state.failureCounts.set(key, count);
  return count;
}
