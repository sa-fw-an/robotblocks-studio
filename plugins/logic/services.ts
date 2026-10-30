import type { BlockCtx, PlainObject } from '@rbs/plugin-api';

/** How a plugin writes one of its own values as text for print and plus; undefined when the value isn't one of its. */
export type ValueText = (ctx: BlockCtx, value: PlainObject) => string | undefined;

/** The `logic` service: what other plugins' blocks ask of logic (11 §5.1). */
export type LogicService = {
  /** Shows this text as a `print` block would, for the block's thread, so a `show` block of another plugin prints too. */
  print(ctx: BlockCtx, text: string): void;
  /** Lets another plugin say how its values print, like music's pitch as C4. Call it in `start`. */
  addValueText(toText: ValueText): void;
  /** A plugin value as print and plus show it: as the plugin that owns it writes it, else as its JSON. */
  printedText(ctx: BlockCtx, value: PlainObject): string;
};
