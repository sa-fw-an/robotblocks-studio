import type { PlainValue } from '@rbs/plugin-api';

/** One value read for a slot: a plain value, or a block plugged in. */
export type ReadItem = { plain: PlainValue } | { block: ReadBlock };

/** What a slot holds: one value, or a list of them for a slot that grows. */
export type ReadSlot = ReadItem | { list: ReadItem[] };

/** A block read from the code, with its slots and the blocks in its mouths, before it has an id. */
export type ReadBlock = {
  name: string;
  line: number;
  slots: Record<string, ReadSlot>;
  inside: Record<string, ReadBlock[]>;
  // Folded to its top row in the editor, written as `// folded` at the end of the line that opens its first mouth.
  collapsed?: true;
};

/** One mouth read from the code: the line of its `{`, and its blocks, top to bottom. */
export type ReadMouth = { line: number; blocks: ReadBlock[] };

/** One stack read from the code: its function's name, like `stack2`, and its blocks, top to bottom. */
export type ReadStack = { name: string; blocks: ReadBlock[] };
