import type { ModelRequest } from './model-types.ts';

// Every kind of line break and other control sign, and the quote that ends a name in a prompt.
const NOT_IN_A_NAME = /[\p{Cc}\p{Zl}\p{Zp}\s"]+/gu;
const MOST_NAME_CHARS = 40;
// The signs that end a part marked as data, so text inside can't step out of it.
const ENDS_OF_DATA = /```|<\/project/gi;

/** A name from a project someone else may have made, on one line and short, so it can't pass for a rule in a prompt. */
export function shortName(name: string): string {
  // By whole characters, so a letter made of two units is never cut in half.
  return Array.from(name.replace(NOT_IN_A_NAME, ' ').trim()).slice(0, MOST_NAME_CHARS).join('');
}

// The first half of a letter made of two units, which a cut can leave at the end.
const HALF_A_LETTER = /[\uD800-\uDBFF]$/;

/** The start of a text the learner can't shorten, so a long one is cut instead of refused. */
export function cutText(text: string, mostChars: number): string {
  return text.length <= mostChars ? text : text.slice(0, mostChars).replace(HALF_A_LETTER, '');
}

/** A project's text as it goes between the marks that say it is data. */
export function asData(text: string): string {
  return text.replace(ENDS_OF_DATA, "'''");
}

// A guard over every tool: each keeps its own prompt well under this.
const MOST_PROMPT_CHARS = 60_000;

/** Whether a prompt is so long that it would use up a provider's day in a few asks. */
export function isPromptTooLong({ system, messages }: ModelRequest): boolean {
  const chars = messages.reduce((sum, { text }) => sum + text.length, system.length);
  return chars > MOST_PROMPT_CHARS;
}
