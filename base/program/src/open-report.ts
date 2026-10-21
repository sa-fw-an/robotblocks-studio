import type { BlockId } from '@rbs/plugin-api';

// One thing the open check found. The App turns each kind into plain words from its text files (05 §6).
export type OpenProblem =
  | { kind: 'startNotAtTop'; block: BlockId }
  | { kind: 'startOrEndWithNext'; block: BlockId }
  | { kind: 'wrongPlace'; block: BlockId };
