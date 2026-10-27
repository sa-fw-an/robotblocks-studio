import type { BlockId } from '@rbs/plugin-api';

/** The `ensemble` service: the names turtles go by, for plugins that hear about turtles from outside a block, like sensors (11 §9). */
export type EnsembleService = {
  /** The name this start stack's turtle goes by in the live run, as the ensemble blocks name it. Undefined if it is no start stack. */
  memberName(stack: BlockId): string | undefined;
};
