import type { KeyboardEvent, ReactNode } from 'react';
import { stepWord } from './mode-blocks';
import type { ModeSteps } from './mode-pattern';
import { wedgePath, wordPlace } from './wedge-path';

const SIZE = 300;
const MIDDLE = SIZE / 2;
const STEP_RING = { inner: 82, outer: MIDDLE, center: MIDDLE };
// The step that is playing is marked on a thin ring inside the steps.
const PLAY_RING = { inner: 62, outer: 76, center: MIDDLE };
const WORD_SIZE = 15;
// With many steps each wedge is narrow, so its word shrinks to fit, down to this size.
const SMALLEST_WORD_SIZE = 7;
const WORD_ROOM = 0.55;

function wordSize(count: number): number {
  const wedgeWidth = (Math.PI * (STEP_RING.inner + STEP_RING.outer)) / count;
  return Math.max(SMALLEST_WORD_SIZE, Math.min(WORD_SIZE, Math.floor(wedgeWidth * WORD_ROOM)));
}

type PictureProps = {
  steps: ModeSteps;
  // The note names of a tuning of named notes, else undefined.
  stepNames: readonly string[] | undefined;
  playingStep: number | undefined;
  label: string;
  modeName: string;
  toggle: (step: number) => void;
};

function pressOnKey(event: KeyboardEvent, press: () => void): void {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  press();
}

function StepWedge(props: PictureProps & { step: number }): ReactNode {
  const { step, steps, toggle } = props;
  const word = stepWord(step, steps.length, props.stepNames);
  const isIn = steps[step] === true;
  const count = steps.length;
  const place = wordPlace(step, count, STEP_RING);
  const press = () => {
    toggle(step);
  };
  return (
    <g
      className="mode-wheel-step"
      role="checkbox"
      aria-checked={isIn}
      aria-label={word}
      aria-disabled={step === 0}
      tabIndex={0}
      onClick={press}
      onKeyDown={(event) => {
        pressOnKey(event, press);
      }}
    >
      <path d={wedgePath(step, count, STEP_RING)} />
      <text
        x={place.x}
        y={place.y}
        textAnchor="middle"
        dominantBaseline="central"
        direction="ltr"
        fontSize={wordSize(count)}
      >
        {word}
      </text>
    </g>
  );
}

/** The mode wheel: a wedge for each step of the octave, the playing step marked inside, and the mode's name in the middle. */
export function ModeWheelPicture(props: PictureProps): ReactNode {
  return (
    <svg
      role="group"
      aria-label={props.label}
      className="mode-wheel-picture"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
    >
      {Array.from({ length: props.steps.length }, (_unused, step) => (
        <StepWedge key={step} step={step} {...props} />
      ))}
      {props.playingStep !== undefined && (
        <path
          className="mode-wheel-playing"
          d={wedgePath(props.playingStep % props.steps.length, props.steps.length, PLAY_RING)}
        />
      )}
      <text
        x={MIDDLE}
        y={MIDDLE}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={WORD_SIZE}
        className="mode-wheel-name"
      >
        {props.modeName}
      </text>
    </svg>
  );
}
