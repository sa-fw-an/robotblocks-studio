import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import type { RefObject } from 'react';
import { SIGN_WIDTH } from '../change-room';
import { keySignatureSigns } from '../key-signature-signs';
import { stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';
import { AccidentalSign } from './accidental-sign';
import type { KeyPlace } from './staff-signatures';

/** Where the score's view starts along the timeline, in the score's own pixels, and a way to hear when it scrolls. */
export type ScrollEdge = { read: () => number; subscribe: (listener: () => void) => () => void };

// Before the score is drawn in a frame, the view starts at the timeline's start.
const NOT_SCROLLED: ScrollEdge = { read: () => 0, subscribe: () => () => undefined };

/** The score frame's scroll edge, for the key signatures in the staff names. */
export const ScrollEdgeContext = createContext<ScrollEdge>(NOT_SCROLLED);

/** The scroll edge of the score's frame, drawn at `zoom`. */
export function useScrollEdge(
  frameRef: RefObject<HTMLDivElement | null>,
  zoom: number,
): ScrollEdge {
  return useMemo(
    () => ({
      read: () => (frameRef.current?.scrollLeft ?? 0) / zoom,
      subscribe: (listener: () => void) => {
        const frame = frameRef.current;
        frame?.addEventListener('scroll', listener);
        return () => {
          frame?.removeEventListener('scroll', listener);
        };
      },
    }),
    [frameRef, zoom],
  );
}

// The last key signature that has scrolled in under the staff names; -1 while none has.
function placeInForce(places: readonly KeyPlace[], edge: number): number {
  return places.findLastIndex((place) => place.x < edge);
}

type KeyInForceProps = { places: KeyPlace[]; clef: Clef; range: StaffRange; x: number };

/** The key in force at the view's left edge, after the clef in a staff's name cell: sheet music writes the key again at the start of every line, so a reader always knows the sharps and flats (11 §6.4). */
export function KeyInForce({ places, clef, range, x }: KeyInForceProps) {
  const edge = useContext(ScrollEdgeContext);
  const index = useSyncExternalStore(edge.subscribe, () => placeInForce(places, edge.read()));
  const place = places[index];
  if (place === undefined) return null;
  // A grand staff writes the key on both staves, one above the other.
  const clefs: Clef[] = clef === 'grand' ? ['treble', 'bass'] : [clef];
  return (
    <g data-key-in-force={place.key.fifths}>
      {clefs.flatMap((staffClef) =>
        keySignatureSigns(place.key, staffClef).map((sign, signIndex) => (
          <AccidentalSign
            key={`${staffClef}-${String(signIndex)}`}
            alter={sign.alter}
            x={x + signIndex * SIGN_WIDTH}
            y={stepY(range, sign.step)}
          />
        )),
      )}
    </g>
  );
}
