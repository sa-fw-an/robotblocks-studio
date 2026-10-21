import type { PlainObject } from '@rbs/plugin-api';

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
