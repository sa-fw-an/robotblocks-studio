import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { SlideStep } from './slide-path';

const PICTURE_HEIGHT = 60;
const PICTURE_MARGIN = 4;

type SlidesProps = {
  find: (key: string) => string;
  steps: readonly SlideStep[];
  isUpdate: boolean;
  play: () => void;
  makeBlocks: () => void;
  remove: () => void;
};

// Higher pitches are drawn higher, evenly by ear: an octave is as tall anywhere.
function heightScale(steps: readonly SlideStep[]) {
  const pitches = steps.flatMap(({ hz }) => (hz === null ? [] : [Math.log2(hz)]));
  const lowest = Math.min(...pitches);
  const span = Math.max(...pitches) - lowest;
  const room = PICTURE_HEIGHT - 2 * PICTURE_MARGIN;
  return (hz: number) => {
    const part = span === 0 ? 1 / 2 : (Math.log2(hz) - lowest) / span;
    return PICTURE_HEIGHT - PICTURE_MARGIN - part * room;
  };
}

// The line slides to each pitch in a sixteenth note, then stays, as the recording sounds. A rest is a gap.
function linePath(steps: readonly SlideStep[]): string {
  const heightOf = heightScale(steps);
  let time = 0;
  let isDrawing = false;
  const parts = steps.map(({ hz, sixteenths }) => {
    const start = time;
    time += sixteenths;
    if (hz === null) {
      isDrawing = false;
      return '';
    }
    const height = heightOf(hz);
    const from = isDrawing
      ? `L${String(start + 1)} ${String(height)}`
      : `M${String(start)} ${String(height)}`;
    isDrawing = true;
    return `${from}H${String(time)}`;
  });
  return parts.join('');
}

/** The recorded slides as a line of pitch over time, to play, write as blocks or delete. */
export function RecordedSlides({ find, steps, isUpdate, ...act }: SlidesProps): ReactNode {
  if (steps.length === 0) return null;
  const length = steps.reduce((sum, { sixteenths }) => sum + sixteenths, 0);
  return (
    <section className="rbs-tool-card pitch-slider-recording" aria-label={find('recorded')}>
      <h3 className="rbs-tool-heading">{find('recorded')}</h3>
      <svg
        className="pitch-slider-line"
        viewBox={`0 0 ${String(length)} ${String(PICTURE_HEIGHT)}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={linePath(steps)} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="rbs-tool-actions">
        <button type="button" onClick={act.play}>
          <Icon name="play" />
          {find('playRecording')}
        </button>
        <button type="button" onClick={act.makeBlocks}>
          <Icon name="blocks" />
          {find(isUpdate ? 'updateBlocks' : 'makeBlocks')}
        </button>
        <button type="button" onClick={act.remove}>
          <Icon name="trash" />
          {find('deleteRecording')}
        </button>
      </div>
    </section>
  );
}
