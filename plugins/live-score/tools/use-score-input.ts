import type { FocusEvent, KeyboardEvent, MouseEvent, RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { findScoreKeeper } from '../score-keeper';
import { dropEdit, keyEdit } from './note-edits';
import { useEditKeys } from './use-edit-keys';
import { useNoteDrag } from './use-note-drag';
import { NOTE, useNoteKeys } from './use-note-keys';

// Clicking a note, or Enter on it, shows the block that played it in the editor (11 §6.4).
function showNoteBlock(api: PluginApi, target: EventTarget): void {
  const note = target instanceof Element ? target.closest(NOTE) : null;
  const block = note?.getAttribute('data-block') ?? null;
  if (block !== null) api.tools.showBlock(block);
}

/** Everything the mouse and the keys do on the score, as the score's event handlers (11 §6.4). */
export function useScoreInput(
  api: PluginApi,
  scrollRef: RefObject<HTMLDivElement | null>,
  say: (words: string) => void,
) {
  const keeper = findScoreKeeper(api);
  const noteKeys = useNoteKeys(scrollRef);
  const editKeys = useEditKeys((note, key) => keyEdit(api, keeper, note, key), say);
  const drag = useNoteDrag((drop) => {
    const words = dropEdit(api, keeper, drop);
    if (words !== undefined) say(words);
  });
  return {
    onFocus(event: FocusEvent) {
      noteKeys.onFocus(event);
      editKeys.onFocus(event);
    },
    onClick(event: MouseEvent) {
      if (!drag.isClickAfterDrag()) showNoteBlock(api, event.target);
    },
    onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Enter') showNoteBlock(api, event.target);
      editKeys.onKeyDown(event);
      // Shift with an arrow changes a picked note's length; it never moves to another note.
      if (!event.defaultPrevented && !event.shiftKey) noteKeys.onKeyDown(event);
    },
    onPointerDown: drag.onPointerDown,
    onPointerMove: drag.onPointerMove,
    onPointerUp: drag.onPointerUp,
    onPointerCancel: drag.onPointerCancel,
  };
}
