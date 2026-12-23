import { useState } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';

// The arrow keys move a step by 1 cent, or 10 with Shift.
const CENTS_PER_KEY = 1;
const CENTS_PER_SHIFT_KEY = 10;
const CENTS_DECIMALS = 1;
// A click may move the pointer a little; only a longer move is a drag.
const DRAG_START_PIXELS = 4;
const DOT_SIZE = 8;
const PICKED_DOT_SIZE = 12;
const MOVE_KEYS: Record<string, number> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
};

type StepDotProps = {
  index: number;
  cents: number;
  octaveCents: number;
  isPicked: boolean;
  label: string;
  // Where a dot this many cents up sits, and how many cents up a point on the page is.
  placeOf: (cents: number) => { x: number; y: number };
  centsAt: (event: PointerEvent<SVGCircleElement>) => number;
  pick: (step: number) => void;
  // Only the custom temperament's steps move; the others leave this out.
  move?: (step: number, cents: number) => void;
};

function keyCents(event: KeyboardEvent): number | undefined {
  const direction = MOVE_KEYS[event.key];
  if (direction === undefined) return undefined;
  return direction * (event.shiftKey ? CENTS_PER_SHIFT_KEY : CENTS_PER_KEY);
}

/** Where the pointer was pressed, and the cents it has dragged the dot to, once it has moved far enough. */
type Drag = { startX: number; startY: number; cents?: number };

// A drag shows the dot where the pointer is, and changes the step once, when it lets go.
function useDrag(props: StepDotProps) {
  const [drag, setDrag] = useState<Drag | undefined>(undefined);
  const { move, index, centsAt } = props;
  const canMove = move !== undefined && index > 0;
  return {
    shownCents: drag?.cents ?? props.cents,
    onPointerDown: (event: PointerEvent<SVGCircleElement>) => {
      if (!canMove) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag({ startX: event.clientX, startY: event.clientY });
    },
    onPointerMove: (event: PointerEvent<SVGCircleElement>) => {
      if (drag === undefined) return;
      const moved = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (drag.cents === undefined && moved < DRAG_START_PIXELS) return;
      setDrag({ ...drag, cents: centsAt(event) });
    },
    onPointerUp: () => {
      setDrag(undefined);
      if (drag?.cents !== undefined) move?.(index, drag.cents);
    },
    // The browser took the touch over, as for a scroll, so the step stays where it was.
    onPointerCancel: () => {
      setDrag(undefined);
    },
  };
}

// A step that moves is a slider to screen readers: its cents, from 0 to the octave.
function sliderParts({ label, cents, octaveCents }: StepDotProps) {
  return {
    tabIndex: 0,
    role: 'slider',
    'aria-label': label,
    'aria-valuemin': 0,
    'aria-valuemax': octaveCents,
    'aria-valuenow': Number(cents.toFixed(CENTS_DECIMALS)),
  };
}

/** One step of the temperament on the circle. Pressing it plays it; a custom step can be dragged, or moved by the arrow keys. */
export function StepDot(props: StepDotProps): ReactNode {
  const { index, isPicked, move } = props;
  const drag = useDrag(props);
  const place = props.placeOf(drag.shownCents);
  const canMove = move !== undefined && index > 0;
  return (
    <circle
      cx={place.x}
      cy={place.y}
      r={isPicked ? PICKED_DOT_SIZE : DOT_SIZE}
      className="temperament-dot"
      data-picked={isPicked || undefined}
      data-movable={canMove || undefined}
      {...(canMove ? sliderParts(props) : {})}
      onClick={() => {
        props.pick(index);
      }}
      onKeyDown={(event) => {
        const by = keyCents(event);
        if (!canMove || by === undefined) return;
        event.preventDefault();
        move(index, props.cents + by);
      }}
      onPointerDown={drag.onPointerDown}
      onPointerMove={drag.onPointerMove}
      onPointerUp={drag.onPointerUp}
      onPointerCancel={drag.onPointerCancel}
    />
  );
}
