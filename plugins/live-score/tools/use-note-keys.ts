import { useLayoutEffect, useRef } from 'react';
import type { FocusEvent, KeyboardEvent, RefObject } from 'react';
import { noteAfterKey } from '../note-keys';

/** Every note, drum and move of the score: a button carrying its block's id in `data-block`. */
export const NOTE = '.live-score-note';
const STAFF = '[data-staff]';

// Where a note is drawn along the timeline, which each note carries in `data-x`.
function xOf(note: Element): number {
  return Number(note.getAttribute('data-x'));
}

// Each staff's notes, top staff first, each in time order.
function readStaves(scroller: HTMLElement): Element[][] {
  return [...scroller.querySelectorAll(STAFF)].map((staff) =>
    [...staff.querySelectorAll(NOTE)].toSorted((first, second) => xOf(first) - xOf(second)),
  );
}

// Only one note is a Tab stop, so the whole score is one Tab stop (WAI-ARIA roving tabindex).
function setTabStop(scroller: HTMLElement, current: Element | null): void {
  const notes = [...scroller.querySelectorAll(NOTE)];
  const stop = current !== null && notes.includes(current) ? current : notes[0];
  for (const note of notes) note.setAttribute('tabindex', note === stop ? '0' : '-1');
}

function findPlace(staves: Element[][], note: Element) {
  const staff = staves.findIndex((notes) => notes.includes(note));
  return { staff, index: staves[staff]?.indexOf(note) ?? -1 };
}

/** Lets the keyboard move through the score: Left and Right go note to note in time, Up and Down between staves. */
export function useNoteKeys(scrollRef: RefObject<HTMLDivElement | null>) {
  const current = useRef<Element | null>(null);
  // React doesn't own the notes' tabindex, so it is set again after every draw.
  useLayoutEffect(() => {
    if (scrollRef.current !== null) setTabStop(scrollRef.current, current.current);
  });
  const onFocus = (event: FocusEvent) => {
    const note = event.target.closest(NOTE);
    if (note === null || scrollRef.current === null) return;
    current.current = note;
    setTabStop(scrollRef.current, note);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const scroller = scrollRef.current;
    const note = event.target instanceof Element ? event.target.closest(NOTE) : null;
    if (scroller === null || note === null) return;
    const staves = readStaves(scroller);
    const places = staves.map((notes) => notes.map(xOf));
    const next = noteAfterKey(places, findPlace(staves, note), event.key);
    const nextNote = next === undefined ? undefined : staves[next.staff]?.[next.index];
    if (nextNote === undefined) return;
    event.preventDefault();
    if (nextNote instanceof SVGElement) nextNote.focus();
  };
  return { onFocus, onKeyDown };
}
