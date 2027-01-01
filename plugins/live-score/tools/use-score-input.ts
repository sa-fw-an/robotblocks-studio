import type { FocusEvent, KeyboardEvent, MouseEvent, RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { findScoreKeeper } from '../score-keeper';
import type { ScoreKeeper } from '../score-keeper';
import { addNote } from '../add-note';
import type { Timeline } from '../timeline';
import { dropEdit, isEditKey, keyEdit, repeatWords, rollSpotAt } from './note-edits';
import type { PickedNote } from './note-actions';
import { useEditKeys } from './use-edit-keys';
import { useNoteDrag } from './use-note-drag';
import { NOTE, useNoteKeys } from './use-note-keys';
import { useScorePlayback } from './use-score-playback';

function noteOf(target: EventTarget): Element | null {
  return target instanceof Element ? target.closest(NOTE) : null;
}

// Clicking a note, or Enter on it, shows the block that played it in the editor.
function showNoteBlock(api: PluginApi, target: EventTarget): void {
  const note = noteOf(target);
  const block = note?.getAttribute('data-block') ?? null;
  if (block !== null) api.tools.showBlock(block);
}

// In Edit, a click on an empty piano-roll spot adds a note there; on a note, a click shows the
// note's block and gives the note, to be picked.
function clickScore(
  api: PluginApi,
  keeper: ScoreKeeper,
  event: MouseEvent,
  parts: ScoreInputParts,
): Element | null {
  const spot = parts.isEditing ? rollSpotAt(event.target, event, parts) : undefined;
  if (spot !== undefined) {
    parts.say(addNote(api, keeper, spot));
    return null;
  }
  showNoteBlock(api, event.target);
  return noteOf(event.target);
}

// Says the words an edit gave, if it gave some; gives whether it did.
function sayAny(say: (words: string) => void, words: string | undefined): boolean {
  if (words !== undefined) say(words);
  return words !== undefined;
}

// The note block and run time of a picked note head, for the toolbar's buttons; null for a move or a bar number.
function pickedNoteOf(note: Element | null): PickedNote | null {
  const noteBlock = note?.getAttribute('data-note') ?? null;
  if (note === null || noteBlock === null) return null;
  return { noteBlock, at: Number(note.getAttribute('data-start')) };
}

// Changing notes by keys or by dragging, only in Edit; starting to change a note whose block played more than once says so.
// Condensed is a view only, so a try at an edit there says to switch to Separate parts.
function useNoteChanges(api: PluginApi, keeper: ScoreKeeper, parts: ScoreInputParts) {
  const { say, onPick, isEditing, isCondensed } = parts;
  const refusal = api.text.find('edit.condensed');
  const sayIfRepeated = (note: Element) =>
    !isCondensed && sayAny(say, repeatWords(api, keeper, note));
  const editByKey = (note: Element, key: string) => {
    if (!isCondensed) return keyEdit(api, keeper, note, key);
    return isEditKey(key) ? refusal : undefined;
  };
  const editKeys = useEditKeys(
    (note, key) => sayAny(say, editByKey(note, key)),
    (note) => {
      if (note !== null && isEditing) sayIfRepeated(note);
      onPick(pickedNoteOf(note));
    },
    isEditing,
  );
  const { isClickAfterDrag, ...dragPointer } = useNoteDrag(
    (drop) => sayAny(say, isCondensed ? refusal : dropEdit(api, keeper, drop, parts.timeline)),
    sayIfRepeated,
    parts.zoom,
  );
  return { editKeys, isClickAfterDrag, dragPointer: isEditing ? dragPointer : {} };
}

/** What the score does with input: where it scrolls, how it says what an edit did, how a move's numbers open, who hears a note being picked, how big the score is drawn and how it is spaced, and whether it is in Edit and in Condensed. */
type ScoreInputParts = {
  scrollRef: RefObject<HTMLDivElement | null>;
  say: (words: string) => void;
  openNumbers: (note: Element | null) => void;
  onPick: (picked: PickedNote | null) => void;
  zoom: number;
  timeline: Timeline;
  isEditing: boolean;
  isCondensed: boolean;
};

/** Everything the pointer and the keys do on the score, as the score's event handlers. A click or tap on a note shows its block and picks it; a double-click or F2 opens a move's numbers. Only Edit changes the blocks, and in Condensed nothing does. */
export function useScoreInput(api: PluginApi, parts: ScoreInputParts) {
  const { scrollRef, isEditing } = parts;
  // Only Edit opens a move's numbers.
  const openNumbers = (note: Element | null) => {
    if (isEditing) parts.openNumbers(note);
  };
  const keeper = findScoreKeeper(api);
  const noteKeys = useNoteKeys(scrollRef);
  const changes = useNoteChanges(api, keeper, parts);
  const { editKeys, isClickAfterDrag, dragPointer } = changes;
  const playback = useScorePlayback(api);
  return {
    onFocus(event: FocusEvent) {
      noteKeys.onFocus(event);
      editKeys.onFocus(event);
    },
    onClick(event: MouseEvent) {
      if (isClickAfterDrag() || playback.playBarAt(event.target)) return;
      const note = clickScore(api, keeper, event, parts);
      if (note !== null) editKeys.pick(note);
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
