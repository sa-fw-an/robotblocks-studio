import type { BlockCtx } from '@rbs/plugin-api';

/** The `logic` service: what other plugins' blocks ask of logic (11 §5.1). */
export type LogicService = {
  /** Shows this text as a `print` block would, for the block's thread, so a `show` block of another plugin prints too. */
  print(ctx: BlockCtx, text: string): void;
};
