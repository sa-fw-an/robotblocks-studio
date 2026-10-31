import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import type { BlockId } from '@rbs/plugin-api';
import { NOTE } from './use-note-keys';

/** Draws a note dashed while its block, or its note block, has been changed from the score since the last Play (11 §6.4). */
export function useChangedMarks(
  scrollRef: RefObject<HTMLDivElement | null>,
  changedBlocks: Set<BlockId>,
) {
  // Like the Tab stop, the mark is set again after every draw, so a redrawn note keeps it.
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (scroller === null) return;
    for (const note of scroller.querySelectorAll(NOTE)) {
      const blocks = [note.getAttribute('data-block'), note.getAttribute('data-note')];
      const isChanged = blocks.some((block) => block !== null && changedBlocks.has(block));
      note.classList.toggle('is-changed', isChanged);
    }
  });
}
