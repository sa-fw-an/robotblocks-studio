import type { ReactNode } from 'react';
import type { TemperamentStep } from './temperament-steps';

const SIZE = 280;
const MIDDLE = SIZE / 2;
const TICK_RADIUS = 120;
const TICK_LENGTH = 10;
const DOT_RADIUS = 92;
const DOT_SIZE = 8;
const DEGREES_PER_CENT = 360 / 1200;
const SEMITONES = 12;

type CircleProps = {
  steps: readonly TemperamentStep[];
  pickedStep: number | undefined;
  label: string;
  pick: (step: number) => void;
};

// 0 cents is at the top, as on v3's circle, and the octave goes once round clockwise.
function pointAt(radius: number, cents: number): { x: number; y: number } {
  const radians = ((cents * DEGREES_PER_CENT - 90) * Math.PI) / 180;
  return { x: MIDDLE + radius * Math.cos(radians), y: MIDDLE + radius * Math.sin(radians) };
}

function SemitoneTicks(): ReactNode {
  return Array.from({ length: SEMITONES }, (_unused, semitone) => {
    const inner = pointAt(TICK_RADIUS - TICK_LENGTH, semitone * 100);
    const outer = pointAt(TICK_RADIUS, semitone * 100);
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
export function TemperamentCircle({ steps, pickedStep, label, pick }: CircleProps): ReactNode {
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
      <SemitoneTicks />
      {steps.map((step, index) => {
        const place = pointAt(DOT_RADIUS, step.cents);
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
