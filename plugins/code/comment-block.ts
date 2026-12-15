import type { ProjectSlotValue } from '@rbs/plugin-api';

/** The block written as a `//` comment on a line of its own. */
export const COMMENT_BLOCK = 'logic.comment';

/** The `//` line a comment block's text is written as, or undefined when it can't be one: a plugged block, a line break, or a `!` first, which reads as a `// !` line. Then it is written as its call. */
export function writeCommentLine(text: ProjectSlotValue): string | undefined {
  if (typeof text !== 'string' || /[\r\n]/.test(text) || text.startsWith('!')) return undefined;
  return text === '' ? '//' : `// ${text}`;
}

/** The text of a comment line: what follows `//`, without the one space after it. */
export function readCommentText(comment: string): string {
  const text = comment.slice('//'.length);
  return text.startsWith(' ') ? text.slice(1) : text;
}
