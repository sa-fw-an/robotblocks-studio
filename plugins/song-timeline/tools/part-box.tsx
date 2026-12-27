import { nameKey } from '@rbs/plugin-api';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import type { Span } from '../layout';
import { factsOfBox, nameOfBox } from './box-words';
import type { Timeline } from './use-timeline';

// Free room between two boxes, and the narrowest a very short one is drawn, in pixels.
const BOX_GAP = 2;
const NARROWEST_BOX = 6;

type PartBoxProps = {
  timeline: Timeline;
  span: Span;
  pixelsPerSecond: number;
  isChosen: boolean;
  isTabStop: boolean;
  // How far a drag has moved it, in pixels.
  movedBy: number | undefined;
  press: (event: PointerEvent) => void;
};

type BoxStyle = CSSProperties & Record<'--timeline-fill' | '--timeline-edge', string | undefined>;

function boxStyle({ timeline, span, pixelsPerSecond, movedBy }: PartBoxProps): BoxStyle {
  const [part] = span.box.parts;
  const color = part === undefined ? undefined : timeline.colors.get(nameKey(part));
  return {
    left: span.at * pixelsPerSecond,
    width: Math.max(span.seconds * pixelsPerSecond - BOX_GAP, NARROWEST_BOX),
    transform: movedBy === undefined ? undefined : `translateX(${String(movedBy)}px)`,
    '--timeline-fill': color === undefined ? undefined : `var(--block-${color}-fill)`,
    '--timeline-edge': color === undefined ? undefined : `var(--block-${color}-stroke)`,
  };
}

/** One box of the timeline, as wide as it lasts: a part in its colour, or other blocks in a plain one. */
export function PartBox(props: PartBoxProps): ReactNode {
  const { timeline, span, isChosen, isTabStop, movedBy, press } = props;
  const { api, times, choose } = timeline;
  const { box } = span;
  const name = nameOfBox(api, box);
  const facts = factsOfBox(api, span, times?.bars ?? []);
  return (
    <div
      role="gridcell"
      data-box={box.id}
      className="song-timeline-box"
      aria-label={[name, ...facts].join(', ')}
      aria-selected={isChosen}
      tabIndex={isTabStop ? 0 : -1}
      title={[name, ...facts].join(', ')}
      data-other={box.parts.length === 0 || undefined}
      data-guess={span.isGuess || undefined}
      data-moving={movedBy === undefined ? undefined : true}
      style={boxStyle(props)}
      onPointerDown={press}
      onFocus={() => {
        if (!isChosen) choose(box.id);
      }}
      onClick={() => {
        if (!isChosen) choose(box.id);
      }}
    >
      <span className="song-timeline-box-name">{name}</span>
      {box.times !== 1 && (
        <span className="song-timeline-box-times">{`×${String(box.times)}`}</span>
      )}
    </div>
  );
}
