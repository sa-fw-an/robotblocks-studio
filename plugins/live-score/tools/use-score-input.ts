import type { FocusEvent, KeyboardEvent, MouseEvent, RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { findScoreKeeper } from '../score-keeper';
import type { ScoreKeeper } from '../score-keeper';
import { addNote } from '../add-note';
import { dropEdit, keyEdit, repeatWords, rollSpotAt } from './note-edits';
import { useEditKeys } from './use-edit-keys';
import { useNoteDrag } from './use-note-drag';
import { NOTE, useNoteKeys } from './use-note-keys';
import { useScorePlayback } from './use-score-playback';

function noteOf(target: EventTarget): Element | null {
  return target instanceof Element ? target.closest(NOTE) : null;
}

// Clicking a note, or Enter on it, shows the block that played it in the editor (11 §6.4).
function showNoteBlock(api: PluginApi, target: EventTarget): void {
  const note = noteOf(target);
  const block = note?.getAttribute('data-block') ?? null;
  if (block !== null) api.tools.showBlock(block);
}

// Says the words an edit gave, if it gave some; gives whether it did.
function sayAny(say: (words: string) => void, words: string | undefined): boolean {
  if (words !== undefined) say(words);
  return words !== undefined;
}

// Changing notes by keys or by dragging; starting to change a note whose block played more than once says so (11 §6.4).
function useNoteChanges(api: PluginApi, keeper: ScoreKeeper, say: (words: string) => void) {
  const sayIfRepeated = (note: Element) => sayAny(say, repeatWords(api, keeper, note));
  const editKeys = useEditKeys(
    (note, key) => sayAny(say, keyEdit(api, keeper, note, key)),
    sayIfRepeated,
  );
  const { isClickAfterDrag, ...dragPointer } = useNoteDrag(
    (drop) => sayAny(say, dropEdit(api, keeper, drop)),
    sayIfRepeated,
  );
  return { editKeys, isClickAfterDrag, dragPointer };
}

/** Everything the mouse and the keys do on the score, as the score's event handlers (11 §6.4). A double-click or F2 opens a move's numbers. */
export function useScoreInput(
  api: PluginApi,
  scrollRef: RefObject<HTMLDivElement | null>,
  say: (words: string) => void,
  openNumbers: (note: Element | null) => void,
) {
  const keeper = findScoreKeeper(api);
  const noteKeys = useNoteKeys(scrollRef);
  const { editKeys, isClickAfterDrag, dragPointer } = useNoteChanges(api, keeper, say);
  const playback = useScorePlayback(api);
  return {
    onFocus(event: FocusEvent) {
      noteKeys.onFocus(event);
      editKeys.onFocus(event);
    },
    onClick(event: MouseEvent) {
      if (isClickAfterDrag() || playback.playBarAt(event.target)) return;
      const spot = rollSpotAt(event.target, event.clientX, event.clientY);
      if (spot === undefined) showNoteBlock(api, event.target);
      else say(addNote(api, keeper, spot));
    },
    onDoubleClick(event: MouseEvent) {
      openNumbers(noteOf(event.target));
    },
    onKeyDown(event: KeyboardEvent) {
      // A bar number is a button: Enter or Space replays its bar.
      const isPress = event.key === 'Enter' || event.key === ' ';
      if (isPress && playback.playBarAt(event.target)) {
        event.preventDefault();
        return;
      }
      if (event.key === 'F2') openNumbers(noteOf(event.target));
      if (event.key === 'Enter') showNoteBlock(api, event.target);
      if (playback.playKey(event)) return;
      editKeys.onKeyDown(event);
      // Shift with an arrow changes a picked note's length; it never moves to another note.
      if (!event.defaultPrevented && !event.shiftKey) noteKeys.onKeyDown(event);
    },
    ...dragPointer,
    ...playback.pointer,
  };
}
