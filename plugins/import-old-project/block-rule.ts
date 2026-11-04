import type { PlainValue } from '@rbs/plugin-api';

/** How one old block becomes one of ours. The old app lists a block's docks as: arguments, then clamps, then the next block. */
export type BlockRule = {
  name: string;
  // Our slot for each old argument dock, in the old order.
  slots?: string[];
  // Our mouth for each old clamp dock, in the old order.
  mouths?: string[];
  // A Value or Yes/No block: it has no next dock.
  isValue?: boolean;
  // The slot that takes the old block's own value, like a named box's name.
  ownValue?: string;
  readOwnValue?: (value: PlainValue | undefined) => PlainValue;
  // Slot values our block needs that the old block doesn't have as an argument.
  fixed?: Record<string, PlainValue>;
};

/** Our two slots of a block that joins two values, like plus or equal. */
export const TWO_VALUES = ['left', 'right'];
