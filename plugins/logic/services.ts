import type { BlockCtx, Change, PlainObject } from '@rbs/plugin-api';

/** How a plugin writes one of its own values as text for print and plus; undefined when the value isn't one of its. */
export type ValueText = (ctx: BlockCtx, value: PlainObject) => string | undefined;

/** The `logic` service: what other plugins' blocks ask of logic. */
export type LogicService = {
  /** Shows this text as a `print` block would, for the block's thread, so a `show` block of another plugin prints too. */
  print(ctx: BlockCtx, text: string): void;
  /** Lets one other plugin say how its values print, like music's pitch as C4. Call it in `start`; a later call replaces it. */
  addValueText(toText: ValueText): void;
  /** A plugin value as print and plus show it: as the plugin that owns it writes it, else as its JSON. */
  printedText(ctx: BlockCtx, value: PlainObject): string;
};

/** The `logic.actions` service: what a tool that names actions asks of logic. */
export type LogicActionsService = {
  /** The changes that give an action a new name, in its own block and in every block that names it, for the tool's edit step. Undefined when the new name is empty or another action's. */
  renameChanges(name: string, newName: string): Change[] | undefined;
  /** The word when nothing in the project uses it as an action's name, else the word with the first free number after it. */
  freeName(word: string): string;
};
