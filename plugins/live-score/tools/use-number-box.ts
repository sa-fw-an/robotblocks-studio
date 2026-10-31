import { useState } from 'react';
import type { RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { editMove, findMoveKind, readMoveNumbers } from '../edit-move';
import type { MoveTarget } from '../edit-move';
import { findScoreKeeper } from '../score-keeper';
import { repeatWords } from './note-edits';

/** An open number box: the move it changes, that block's numbers now, and where its note sits in the score. */
export type MoveBox = MoveTarget & {
  numbers: Record<string, number>;
  note: Element;
  left: number;
  top: number;
};

/** The small number box a turtle move opens with a double-click or F2: open it on a note, write what was typed, or close it (11 §6.4). */
export function useNumberBox(
  api: PluginApi,
  contentRef: RefObject<HTMLDivElement | null>,
  say: (words: string) => void,
) {
  const [box, setBox] = useState<MoveBox | null>(null);
  const open = (note: Element | null) => {
    const kind = findMoveKind(note?.getAttribute('data-move') ?? null);
    const content = contentRef.current;
    if (note === null || kind === undefined || content === null) return;
    const target = { block: note.getAttribute('data-block') ?? '', kind };
    const read = readMoveNumbers(api, target);
    if ('cantEdit' in read) {
      say(read.cantEdit);
      return;
    }
    const noteBox = note.getBoundingClientRect();
    const contentBox = content.getBoundingClientRect();
    const place = { left: noteBox.left - contentBox.left, top: noteBox.top - contentBox.top };
    setBox({ ...target, numbers: read.numbers, note, ...place });
    const words = repeatWords(api, findScoreKeeper(api), note);
    if (words !== undefined) say(words);
  };
  // Focus goes back to the move, so the keys carry on from where they were.
  const close = () => {
    if (box?.note instanceof SVGElement) box.note.focus();
    setBox(null);
  };
  const write = (typed: Record<string, number>) => {
    if (box === null) return;
    const words = editMove(api, findScoreKeeper(api), box, typed);
    if (words !== undefined) say(words);
    close();
  };
  return { box, open, write, close };
}
