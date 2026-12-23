import type { PlainValue } from './plain-value';

/** One block of a template: its full name, its slot values, and the blocks plugged in and inside it. */
export type TemplateBlock = {
  // A full name, like `logic.case`: one of the plugin's own blocks, or a block of a plugin in its needs or optional needs.
  // While that plugin is off, the palette hides the template.
  name: string;
  // Only the slots that differ from the block's defaults.
  slots?: Record<string, PlainValue>;
  // Value blocks plugged into slots, by slot name.
  plugged?: Record<string, TemplateBlock>;
  // The blocks in each mouth, top first, by mouth name.
  inside?: Record<string, readonly TemplateBlock[]>;
};

/** A palette entry that drops in a small ready-made stack. Plain data; its words are `<plugin>.templates.<name>`. */
export type TemplateDefinition = {
  name: string;
  // Like a block's: this plugin's palette by short name, or a palette of a plugin it needs by full name.
  palette: string;
  // The stack's top block, with everything inside it.
  block: TemplateBlock;
  // The full name of a block this template takes the place of on the palette, like `logic.switch` shown with a case inside.
  insteadOf?: string;
};
