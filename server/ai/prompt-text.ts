import type { ModelRequest } from './model-types.ts';

// Every kind of line break and other control sign.
const BREAKS = /[\p{Cc}\p{Zl}\p{Zp}\s]+/gu;
const MOST_NAME_CHARS = 40;
// The signs that end a part marked as data, so text inside can't step out of it.
const ENDS_OF_DATA = /```|<\/project/gi;

/** Text from outside on one line, and cut when it is given a length, so it can't start a line of a prompt, where instructions sit. */
export function oneLine(text: string, mostChars?: number): string {
  // By whole characters, so a letter made of two units is never cut in half.
  return Array.from(text.replace(BREAKS, ' ').trim()).slice(0, mostChars).join('');
}

/** A name from a project someone else may have made, on one line and short, so it can't pass for a rule in a prompt. */
export function shortName(name: string): string {
  // Without the quote that ends a name in a prompt.
  return oneLine(name.replaceAll('"', ' '), MOST_NAME_CHARS);
}

/** A project's text as it goes between the marks that say it is data. */
export function asData(text: string): string {
  return text.replace(ENDS_OF_DATA, "'''");
}

// A guard over every tool: the biggest request there is, 32000 tokens, and an answer of 8000 to it to fix.
const MOST_PROMPT_CHARS = 145_000;

/** Whether a prompt is so long that it would use up a provider's day in a few asks. */
export function isPromptTooLong({ system, messages }: ModelRequest): boolean {
  const chars = messages.reduce((sum, { text }) => sum + text.length, system.length);
  return chars > MOST_PROMPT_CHARS;
}
