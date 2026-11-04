import { useRef } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { NOTE } from './use-note-keys';

/** Changes a picked note by a key, like `ArrowUp` or `Shift+ArrowLeft`; gives whether it used the key. */
type KeyEdit = (note: Element, key: string) => boolean;

/** Hears a note picked, or null when the pick is dropped. */
type PickHeard = (note: Element | null) => void;

// While a note is picked, Up and Down change it and never move to another staff (11 §6.4).
const PICKED_KEYS = ['ArrowUp', 'ArrowDown'];

/** Lets a note be picked, by Space or by `pick` (a click or a tap), so its keys and the toolbar's buttons change it. `onPick` hears each pick, and null when Escape or leaving the note drops it. Only in Edit (`isEditing`) do the keys change it; in View a pick only shows. */
export function useEditKeys(edit: KeyEdit, onPick: PickHeard, isEditing: boolean) {
  const picked = useRef<Element | null>(null);
  const dropPick = () => {
    if (picked.current === null) return;
    picked.current.removeAttribute('aria-pressed');
    picked.current = null;
    onPick(null);
  };
  const pick = (note: Element) => {
    if (picked.current === note) return;
    dropPick();
    picked.current = note;
    note.setAttribute('aria-pressed', 'true');
    onPick(note);
  };
  const onFocus = (event: FocusEvent) => {
    if (event.target.closest(NOTE) !== picked.current) dropPick();
  };
  // Space picks or drops; Escape drops. Gives whether it used the key.
  const pickKey = (note: Element, key: string): boolean => {
    const wasPicked = picked.current === note;
    if (key !== ' ' && !(key === 'Escape' && wasPicked)) return false;
    if (key === ' ' && !wasPicked) pick(note);
    else dropPick();
    return true;
  };
  // A key it uses is kept from the arrow keys that move between notes, and from the window.
  const onKeyDown = (event: KeyboardEvent) => {
    const note = event.target instanceof Element ? event.target.closest(NOTE) : null;
    if (note === null) return;
    if (pickKey(note, event.key)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (!isEditing || picked.current !== note) return;
    const isUsed = edit(note, event.shiftKey ? `Shift+${event.key}` : event.key);
    if (isUsed || PICKED_KEYS.includes(event.key)) event.preventDefault();
  };
  return { onFocus, onKeyDown, pick };
}
