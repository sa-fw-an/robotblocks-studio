import { createContext } from 'react';
import type { Announcer } from '../access/announcer';
import type { MeasureText } from '../editor/layout-types';
import type { FindText } from '../find-text';

/** The words a base picker shows: the App's text, the shown word for each of a dropdown's ids, the app's one announcer, and how wide words are. */
export type PickerWords = {
  findText: FindText;
  // Dropdowns save a fixed id, never the shown word (04 §5.4).
  findOptionWord: (id: string) => string;
  announcer: Pick<Announcer, 'announce'>;
  // The Wheel fits each word inside its wedge.
  measureText: MeasureText;
};

// Without a host, a letter is guessed to be this wide, as a share of the font size.
const GUESSED_LETTER_WIDTH = 0.6;

// Without a host, keys stand in for words, so nothing is ever blank (09 §9.2).
export const PickerWordsContext = createContext<PickerWords>({
  findText: (key) => key,
  findOptionWord: (id) => id,
  announcer: { announce: () => undefined },
  measureText: (text, fontSize) => text.length * fontSize * GUESSED_LETTER_WIDTH,
});

/** Puts values into a text's `{name}` gaps, like `Pick {min} or more.` */
export function fillIn(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (gap, name: string) => values[name] ?? gap);
}
