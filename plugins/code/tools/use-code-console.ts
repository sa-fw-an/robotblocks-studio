import { useState } from 'react';
import type { BlockId } from '@rbs/plugin-api';

/** One line in the console: a problem, something the program printed, or a note from the tool. */
export type ConsoleEntry = {
  kind: 'problem' | 'printed' | 'note';
  words: string;
  // The code line it is about, counted from 1, when there is one.
  line?: number;
  // The block it is about, so a click can show it.
  block?: BlockId;
};

// The console starts this tall, and a drag or the arrow keys keep it between the two ends.
const CONSOLE_START_HEIGHT = 140;
export const CONSOLE_LOWEST_HEIGHT = 72;
export const CONSOLE_HIGHEST_HEIGHT = 480;
// The newest entries are kept; a program that prints forever can't fill the page.
const MOST_ENTRIES = 200;

/** The console's entries, whether it shows, and how tall it is. Adding an entry shows it. */
export function useCodeConsole() {
  const [entries, setEntries] = useState<ConsoleEntry[]>([]);
  const [isShown, setIsShown] = useState(false);
  const [height, setHeight] = useState(CONSOLE_START_HEIGHT);
  const add = (entry: ConsoleEntry) => {
    setEntries((old) => [...old, entry].slice(-MOST_ENTRIES));
    setIsShown(true);
  };
  const resize = (wanted: number) => {
    setHeight(Math.min(CONSOLE_HIGHEST_HEIGHT, Math.max(CONSOLE_LOWEST_HEIGHT, wanted)));
  };
  return {
    entries,
    isShown,
    height,
    add,
    clear: () => {
      setEntries([]);
    },
    setIsShown,
    resize,
  };
}

/** Everything the console panel shows and can do. */
export type CodeConsole = ReturnType<typeof useCodeConsole>;
