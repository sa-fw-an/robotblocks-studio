import type { TemplateBlock } from './templates';

/** One part of a help page: a small title, its words, and a stack of blocks to look at and try. */
export type HelpPagePart = {
  // A full text key with `title` and `text` under it, like `guide.blocks.snap`. Each line of the text is a paragraph.
  words: string;
  // Numbers each line of the text, for things to do one after the other.
  isSteps?: boolean;
  // Drawn as the editor draws blocks, to drag out or tap. Plain data, like a template.
  example?: TemplateBlock;
};

/** A page a plugin adds to Help › Guide. In its words, a full text key in braces, like `{window.play}`,
 * shows the words of that key, so a page always names a button or a block as the app does. */
export type HelpPageDefinition = {
  name: string;
  // A full text key with `title` and `about` under it: the page's name and one line on what it tells.
  words: string;
  parts: readonly HelpPagePart[];
};
