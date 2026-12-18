import type { PointerEvent, ReactNode } from 'react';
import { StepDot } from './step-dot';
import type { ShownTemperament } from './temperament-steps';

const SIZE = 280;
const MIDDLE = SIZE / 2;
const TICK_RADIUS = 120;
const TICK_LENGTH = 10;
const DOT_RADIUS = 92;
const CENTS_PER_SEMITONE = 100;
// 2/1 can work out a hair over 1200 cents; a tick that close to the octave would sit on the 0 tick.
const TICK_ROOM_CENTS = 0.1;

type CircleProps = {
  // The octave, where the temperament repeats, is once round the circle.
  shown: ShownTemperament;
  pickedStep: number | undefined;
  label: string;
  pick: (step: number) => void;
  // Words for a step a person can move, like "Step 3, cents".
  stepLabel: (step: number) => string;
  // Only the custom temperament's steps move; the others leave this out.
  move?: (step: number, cents: number) => void;
};

// 0 cents is at the top, and the octave goes once round clockwise.
function pointAt(radius: number, turn: number): { x: number; y: number } {
  const radians = (turn - 1 / 4) * 2 * Math.PI;
  return { x: MIDDLE + radius * Math.cos(radians), y: MIDDLE + radius * Math.sin(radians) };
}

// A tick for each semitone below the octave: an octave of 3/1 is 1902 cents, so it holds 20, not 12.
function SemitoneTicks({ octaveCents }: { octaveCents: number }): ReactNode {
  const count = Math.ceil((octaveCents - TICK_ROOM_CENTS) / CENTS_PER_SEMITONE);
  return Array.from({ length: count }, (_unused, semitone) => {
    const turn = (semitone * CENTS_PER_SEMITONE) / octaveCents;
    const inner = pointAt(TICK_RADIUS - TICK_LENGTH, turn);
    const outer = pointAt(TICK_RADIUS, turn);
    return (
      <line
        key={semitone}
        x1={inner.x}
        y1={inner.y}
        x2={outer.x}
        y2={outer.y}
        className="temperament-tick"
      />
    );
  });
}

// How far round the circle a pointer is, as cents of the octave: 0 at the top, clockwise.
function centsAtPointer(event: PointerEvent<SVGCircleElement>, octaveCents: number): number {
  const box = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
  if (box === undefined || box.width === 0) return 0;
  const x = ((event.clientX - box.left) / box.width) * SIZE - MIDDLE;
  const y = ((event.clientY - box.top) / box.height) * SIZE - MIDDLE;
  const turn = (Math.atan2(y, x) / (2 * Math.PI) + 1 / 4 + 1) % 1;
  return turn * octaveCents;
}

/** The temperament circle: a tick for each semitone of equal temperament, and a dot for each step, where its cents put it. */
export function TemperamentCircle(props: CircleProps): ReactNode {
  const { shown, pickedStep, label, pick, stepLabel, move } = props;
  const { steps, octave } = shown;
  return (
    // A group, not a picture, so the steps a person can move are reachable inside it.
    <svg
      role="group"
      aria-label={label}
      className="temperament-circle"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
    >
      <circle cx={MIDDLE} cy={MIDDLE} r={TICK_RADIUS} className="temperament-ring" />
      <SemitoneTicks octaveCents={octave.cents} />
      {steps.map((step, index) => (
        <StepDot
          key={index}
          index={index}
          cents={step.cents}
          octaveCents={octave.cents}
          isPicked={index === pickedStep}
          label={stepLabel(index)}
          placeOf={(cents) => pointAt(DOT_RADIUS, cents / octave.cents)}
          centsAt={(event) => centsAtPointer(event, octave.cents)}
          pick={pick}
          move={move}
        />
      ))}
    </svg>
  );
}
