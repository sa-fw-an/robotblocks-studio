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
};
