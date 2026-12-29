import { fieldOf } from '../json.ts';
import { cutText, oneLine } from './prompt-text.ts';

// The most the server reads of the app's own words and lists, each far above the app's longest in any language. A
// label sent once is written for each block of a project, so with no limit a small ask fills the memory.
const MOST_LABEL_CHARS = 200;
const MOST_LINE_CHARS = 1_000;
const MOST_ITEMS = { plugins: 200, offPlugins: 200, slots: 50, mouths: 50, appActions: 500 };
/** The most blocks read, of all plugins together. */
export const MOST_BLOCKS = 2_000;

function textField(value: unknown, name: string, mostChars: number): string {
  const text = fieldOf(value, name);
  return typeof text === 'string' ? oneLine(cutText(text, mostChars)) : '';
}

/** A field with a name, a label or a title, on one line, or '' when there is none. */
export function labelField(value: unknown, name: string): string {
  return textField(value, name, MOST_LABEL_CHARS);
}

/** A field with a longer line, like a block's help or how it is written, or '' when there is none. */
export function lineField(value: unknown, name: string): string {
  return textField(value, name, MOST_LINE_CHARS);
}

/** The items of a list the app sent, or [] when there is none. */
export function listField(value: unknown, name: keyof typeof MOST_ITEMS): unknown[] {
  const list = fieldOf(value, name);
  return Array.isArray(list) ? list.slice(0, MOST_ITEMS[name]) : [];
}
