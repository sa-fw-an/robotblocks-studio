import type { BlockCtx, BlockId, PlainValue, Value } from '@rbs/plugin-api';

/** A heap read from or sent to a web address. `isDone` turns true when the page answers or fails; `text` is what a read gave. */
export type WebTrip = { isDone: boolean; text?: string; failCode?: string };

/** The `data` service: the heaps, for other plugins' blocks, and saving and loading files and web pages for data's own blocks. */
export type DataService = {
  /** The entry at this place, counting from 1, in the heap of another stack's thread. */
  readHeapEntry(ctx: BlockCtx, stack: BlockId, index: number): Value;
  /** Gives the person a file to keep. A headless run, like an export, saves nothing. */
  saveFile(fileName: string, text: string): void;
  /** The text of a data file added to the project, read before Play. Undefined when none is chosen or this browser lacks it. */
  readFile(file: PlainValue): string | undefined;
  /** Starts reading the text at a web address on this app's site or the server's, holding the run until it is done. */
  readWebPage(address: string): WebTrip;
  /** Starts sending text to a web address on this app's site or the server's, holding the run until it is done. */
  sendToWebPage(address: string, text: string): WebTrip;
};
