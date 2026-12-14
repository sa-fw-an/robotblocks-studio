/** A run of words in an answer, in bold or not. */
export type AnswerWords = { text: string; isBold: boolean };

/** One part of an answer: a paragraph, or a list whose items were lines that start with "- " or "* ". */
export type AnswerPart =
  { kind: 'paragraph'; words: AnswerWords[] } | { kind: 'list'; items: AnswerWords[][] };

const LIST_ITEM = /^\s*[-*]\s+/;
const BOLD = /\*\*(.+?)\*\*/g;

// Words between ** and ** are bold; the stars themselves are left out.
function readWords(line: string): AnswerWords[] {
  return line
    .split(BOLD)
    .map((text, index) => ({ text, isBold: index % 2 === 1 }))
    .filter((words) => words.text !== '');
}

// Lines that start with "- " make a list; the other lines next to each other make a paragraph.
function readBlock(lines: string[]): AnswerPart[] {
  const parts: AnswerPart[] = [];
  for (const line of lines) {
    const last = parts.at(-1);
    if (LIST_ITEM.test(line)) {
      const item = readWords(line.replace(LIST_ITEM, ''));
      if (last?.kind === 'list') last.items.push(item);
      else parts.push({ kind: 'list', items: [item] });
    } else if (last?.kind === 'paragraph') {
      last.words.push({ text: ' ', isBold: false }, ...readWords(line));
    } else {
      parts.push({ kind: 'paragraph', words: readWords(line) });
    }
  }
  return parts;
}

/** An answer's text as paragraphs and lists, split at empty lines. The only marks read are lists and
 * bold; the rest stays as plain text, never as HTML. */
export function readAnswer(text: string): AnswerPart[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.split('\n').filter((line) => line.trim() !== ''))
    .flatMap(readBlock);
}
