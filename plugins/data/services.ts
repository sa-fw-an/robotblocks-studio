import type { BlockCtx, BlockId, PlainValue, Value } from '@rbs/plugin-api';

/** The `data` service: the heaps, for other plugins' blocks, and saving and loading files for data's own blocks (11 §6.3). */
export type DataService = {
  /** The entry at this place, counting from 1, in the heap of another stack's thread, as v3's turtle index heap reads it. */
  readHeapEntry(ctx: BlockCtx, stack: BlockId, index: number): Value;
  /** Gives the person a file to keep, like v3's save heap. A headless run, like an export, saves nothing. */
  saveFile(fileName: string, text: string): void;
  /** The text of a data file added to the project, read before Play, like v3's load heap reads. Undefined when none is chosen or this browser lacks it. */
  readFile(file: PlainValue): string | undefined;
};
