import type { ReactNode } from 'react';
import type { HelpPageDefinition } from '@rbs/plugin-api';
import type { FindText } from '../find-text';

// A full text key in braces, like `{window.play}`: it always has a dot, unlike a mark that takes a value.
const NAMED_WORDS = /\{(\w[\w-]*(?:\.[\w-]+)+)\}/;

/** Help words with each named button or block in strong letters, as the app writes it. */
export function GuideWords({ findText, words }: { findText: FindText; words: string }): ReactNode {
  // A split keeps what the group caught, so every second piece is a text key.
  return words
    .split(NAMED_WORDS)
    .map((piece, index) =>
      index % 2 === 0 ? piece : <strong key={index}>{findText(piece)}</strong>,
    );
}

function plainWords(findText: FindText, words: string): string {
  return words
    .split(NAMED_WORDS)
    .map((piece, index) => (index % 2 === 0 ? piece : findText(piece)))
    .join('');
}

/** The lines of a help page's part: a paragraph or a step each. */
export function linesOf(findText: FindText, words: string): string[] {
  return findText(`${words}.text`).split('\n');
}

/** Every line of a page as plain words, for the search: its title, what it is about, then its parts. */
export function pageLines(findText: FindText, page: HelpPageDefinition): string[] {
  const lines = [
    findText(`${page.words}.title`),
    findText(`${page.words}.about`),
    ...page.parts.flatMap((part) => [
      findText(`${part.words}.title`),
      ...linesOf(findText, part.words),
    ]),
  ];
  return lines.map((line) => plainWords(findText, line));
}
