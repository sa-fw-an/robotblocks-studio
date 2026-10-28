import type { PlainValue } from './plain-value';

/** One block of a template: its full name, its slot values, and the blocks plugged in and inside it (04 §11.2). */
export type TemplateBlock = {
  // A full name, like `music.pitch`: one of the plugin's own blocks or a block of a plugin it needs.
  name: string;
  // Only the slots that differ from the block's defaults.
  slots?: Record<string, PlainValue>;
  // Value blocks plugged into slots, by slot name.
  plugged?: Record<string, TemplateBlock>;
  // The blocks in each mouth, top first, by mouth name.
  inside?: Record<string, readonly TemplateBlock[]>;
};

/** A palette entry that drops in a small ready-made stack, like v3's macros. Plain data; its words are `<plugin>.templates.<name>` (04 §11.2). */
export type TemplateDefinition = {
  name: string;
  // Like a block's: this plugin's palette by short name, or a palette of a plugin it needs by full name.
  palette: string;
  // The stack's top block, with everything inside it.
  block: TemplateBlock;
  // The full name of a block this template takes the place of on the palette, as v3 shows `note` with a pitch inside.
  insteadOf?: string;
};
