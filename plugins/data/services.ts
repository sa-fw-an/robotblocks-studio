import type { BlockCtx, BlockId, Value } from '@rbs/plugin-api';

/** The `data` service: the heaps, for other plugins' blocks, and saving files for data's own blocks (11 §6.3). */
export type DataService = {
  /** The entry at this place, counting from 1, in the heap of another stack's thread, as v3's turtle index heap reads it. */
  readHeapEntry(ctx: BlockCtx, stack: BlockId, index: number): Value;
  /** Gives the person a file to keep, like v3's save heap. A headless run, like an export, saves nothing. */
  saveFile(fileName: string, text: string): void;
};
