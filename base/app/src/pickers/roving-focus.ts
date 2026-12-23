import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

type Focusable = HTMLElement | SVGElement;

/** Which item is in the Tab order, and what the arrow keys, Enter and Space do. */
export type RovingFocus = {
  focusIndex: number;
  setFocusIndex: (index: number) => void;
  setElement: (index: number, element: Focusable | null) => void;
  focusElement: (index: number) => void;
  // `key` is given apart from the event, as a mirrored row swaps Left and Right.
  handleKey: (event: KeyboardEvent, key: string, pick: () => void) => void;
};

const STEP_BY_ARROW: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

// One item is in the Tab order at a time; arrows move round the items, Enter or Space picks.
export function useRovingFocus(count: number, startIndex: number): RovingFocus {
  const [focusIndex, setFocusIndex] = useState(startIndex);
  const elements = useRef<(Focusable | null)[]>([]);

  function focusElement(index: number): void {
    elements.current[index]?.focus();
  }

  function handleKey(event: KeyboardEvent, key: string, pick: () => void): void {
    const step = STEP_BY_ARROW[key];
    if (step !== undefined) {
      event.preventDefault();
      const next = (focusIndex + step + count) % count;
      setFocusIndex(next);
      focusElement(next);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      pick();
    }
  }

  function setElement(index: number, element: Focusable | null): void {
    elements.current[index] = element;
  }

  return { focusIndex, setFocusIndex, setElement, focusElement, handleKey };
}
