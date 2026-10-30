import type { ReactNode } from 'react';
import type { ShownTemperament } from './temperament-steps';

const SIZE = 280;
const MIDDLE = SIZE / 2;
const TICK_RADIUS = 120;
const TICK_LENGTH = 10;
const DOT_RADIUS = 92;
const DOT_SIZE = 8;
const CENTS_PER_SEMITONE = 100;
// 2/1 can work out a hair over 1200 cents; a tick that close to the octave would sit on the 0 tick.
const TICK_ROOM_CENTS = 0.1;

type CircleProps = {
  // The octave, where the temperament repeats, is once round the circle.
  shown: ShownTemperament;
  pickedStep: number | undefined;
  label: string;
  pick: (step: number) => void;
};

// 0 cents is at the top, as on v3's circle, and the octave goes once round clockwise (v3 ratioToWheelAngle).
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
        style={{ stroke: 'var(--ui-muted)', strokeWidth: 2 }}
      />
    );
  });
}

/** v3's temperament circle: a tick for each semitone of equal temperament, and a dot for each step, where its cents put it. */
export function TemperamentCircle({ shown, pickedStep, label, pick }: CircleProps): ReactNode {
  const { steps, octave } = shown;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      style={{ display: 'block', width: '100%', maxWidth: SIZE, marginInline: 'auto' }}
    >
      <circle
        cx={MIDDLE}
        cy={MIDDLE}
        r={TICK_RADIUS}
        style={{ fill: 'none', stroke: 'var(--ui-border)', strokeWidth: 2 }}
      />
      <SemitoneTicks octaveCents={octave.cents} />
      {steps.map((step, index) => {
        const place = pointAt(DOT_RADIUS, step.cents / octave.cents);
        const isPicked = index === pickedStep;
        return (
          <circle
            key={index}
            cx={place.x}
            cy={place.y}
            r={isPicked ? DOT_SIZE * 1.5 : DOT_SIZE}
            style={{ fill: isPicked ? 'var(--ui-warning)' : 'var(--ui-accent)', cursor: 'pointer' }}
            onClick={() => {
              pick(index);
            }}
          />
        );
      })}
    </svg>
  );
}
