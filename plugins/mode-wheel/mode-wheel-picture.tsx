import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { stepWord } from './mode-blocks';
import { STEPS_PER_OCTAVE } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';
import { wedgePath, wordPlace } from './wedge-path';

const SIZE = 300;
const MIDDLE = SIZE / 2;
const STEP_RING = { inner: 82, outer: MIDDLE, center: MIDDLE };
// The step that is playing is marked on a thin ring inside the steps.
const PLAY_RING = { inner: 62, outer: 76, center: MIDDLE };
const WORD_SIZE = 15;

type PictureProps = {
  steps: ModeSteps;
  playingStep: number | undefined;
  label: string;
  modeName: string;
  toggle: (step: number) => void;
};

// Wedges are the panel tinted toward the text; steps in the mode take the accent, like the base's wheel (08 §11.2).
function wedgeStyle(isIn: boolean): CSSProperties {
  return {
    fill: isIn ? 'var(--ui-accent)' : 'color-mix(in srgb, var(--ui-text) 6%, var(--ui-panel))',
    stroke: 'var(--ui-panel)',
    strokeWidth: 2,
    cursor: 'pointer',
  };
}

function pressOnKey(event: KeyboardEvent, press: () => void): void {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  press();
}

function StepWedge({ step, steps, toggle }: PictureProps & { step: number }): ReactNode {
  const isIn = steps[step] === true;
  const place = wordPlace(step, STEPS_PER_OCTAVE, STEP_RING);
  const press = () => {
    toggle(step);
  };
  return (
    <g
      role="checkbox"
      aria-checked={isIn}
      aria-label={stepWord(step)}
      aria-disabled={step === 0}
      tabIndex={0}
      onClick={press}
      onKeyDown={(event) => {
        pressOnKey(event, press);
      }}
    >
      <path d={wedgePath(step, STEPS_PER_OCTAVE, STEP_RING)} style={wedgeStyle(isIn)} />
      <text
        x={place.x}
        y={place.y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={WORD_SIZE}
        style={{ fill: isIn ? 'var(--ui-textOnColor)' : 'var(--ui-text)', pointerEvents: 'none' }}
      >
        {stepWord(step)}
      </text>
    </g>
  );
}

/** The mode wheel: a wedge for each of the 12 steps, the playing step marked inside, and the mode's name in the middle. */
export function ModeWheelPicture(props: PictureProps): ReactNode {
  return (
    <svg
      role="group"
      aria-label={props.label}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      style={{ display: 'block', width: '100%', maxWidth: SIZE, marginInline: 'auto' }}
    >
      {Array.from({ length: STEPS_PER_OCTAVE }, (_unused, step) => (
        <StepWedge key={step} step={step} {...props} />
      ))}
      {props.playingStep !== undefined && (
        <path
          d={wedgePath(props.playingStep % STEPS_PER_OCTAVE, STEPS_PER_OCTAVE, PLAY_RING)}
          style={{ fill: 'var(--ui-warning)' }}
        />
      )}
      <text
        x={MIDDLE}
        y={MIDDLE}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={WORD_SIZE}
        style={{ fill: 'var(--ui-text)', fontWeight: 600 }}
      >
        {props.modeName}
      </text>
    </svg>
  );
}
