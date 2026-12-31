/** A run of words in an answer: in bold, as code, or plain. */
export type AnswerWords = { text: string; isBold: boolean; isCode?: true };

/** One part of an answer: a paragraph, a code block, a list whose items were lines that start with "- " or "* ", or steps whose lines start with "1. " or "1) ". */
export type AnswerPart =
  | { kind: 'paragraph'; words: AnswerWords[] }
  | { kind: 'code'; text: string }
  | { kind: 'list'; items: AnswerWords[][] }
  | { kind: 'steps'; start: number; items: AnswerWords[][] };

// A fenced block of code, whose end a model may forget.
const CODE_BLOCK = /```[a-z]*[ \t]*\n([\s\S]*?)(?:```|$)/i;
const LIST_ITEM = /^\s*[-*]\s+/;
const STEP = /^\s*(\d{1,3})[.)]\s+/;
const BOLD_OR_CODE = /(\*\*.+?\*\*|`[^`]+`)/;

function readRun(run: string, isMarked: boolean): AnswerWords {
  if (!isMarked) return { text: run, isBold: false };
  if (run.startsWith('`')) return { text: run.slice(1, -1), isBold: false, isCode: true };
  // A name in bold often has backticks inside the stars.
  return { text: run.slice(2, -2).replaceAll('`', ''), isBold: true };
}

// Words between ** and ** are bold and words between backticks are code; the marks themselves are left out.
function readWords(line: string): AnswerWords[] {
  return line
    .split(BOLD_OR_CODE)
    .map((run, index) => readRun(run, index % 2 === 1))
    .filter((words) => words.text !== '');
}

// Lines that start with "- " make a list and numbered ones make steps; the other lines next to each other make a paragraph.
function readBlock(lines: string[]): AnswerPart[] {
  const parts: AnswerPart[] = [];
  for (const line of lines) {
    const last = parts.at(-1);
    const step = STEP.exec(line);
    if (LIST_ITEM.test(line)) {
      const item = readWords(line.replace(LIST_ITEM, ''));
      if (last?.kind === 'list') last.items.push(item);
      else parts.push({ kind: 'list', items: [item] });
    } else if (step !== null) {
      const item = readWords(line.replace(STEP, ''));
      if (last?.kind === 'steps') last.items.push(item);
      else parts.push({ kind: 'steps', start: Number(step[1]), items: [item] });
    } else if (last?.kind === 'paragraph') {
      last.words.push({ text: ' ', isBold: false }, ...readWords(line));
    } else {
      parts.push({ kind: 'paragraph', words: readWords(line) });
    }
  }
  return parts;
}

function readText(text: string): AnswerPart[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.split('\n').filter((line) => line.trim() !== ''))
    .flatMap(readBlock);
}

/** An answer's text as paragraphs, lists and code blocks, split at empty lines. The only marks read are
 * lists, bold and code; the rest stays as plain text, never as HTML. */
export function readAnswer(text: string): AnswerPart[] {
  return text
    .split(CODE_BLOCK)
    .flatMap((piece, index) =>
      index % 2 === 0 ? readText(piece) : [{ kind: 'code', text: piece.trimEnd() }],
    );
}
