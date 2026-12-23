import { useContext, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { WheelProps, WheelWedge } from '@rbs/plugin-api';
import { useLayoutSize } from '../window/layout-size';
import { PickerWordsContext } from './picker-words';
import { useRovingFocus } from './roving-focus';
import { useTypedValue } from './typed-value';
import { TypedValueBox } from './typed-value-box';
import { WheelList } from './wheel-list';
import { MIDDLE_RADIUS_PX, layOutWheel } from './wheel-layout';
import type { RingLayout } from './wheel-layout';
import { wedgeMiddle, wedgePath } from './wedge-shape';
import type { Ring } from './wedge-shape';
import type { WordFit } from './wedge-words';

const PERCENT = 100;
// Two lines sit one line height apart, centred on the wedge's middle.
const LINE_HEIGHT_EM = 1.2;

type WedgeViewProps = {
  wedge: WheelWedge;
  ring: Ring;
  fit: WordFit;
  index: number;
  count: number;
  isPicked: boolean;
  isFocused: boolean;
  isTabStop: boolean;
  setElement: (element: SVGPathElement | null) => void;
  onPick: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onFocusChange: (hasFocus: boolean) => void;
};

// The word on one line, or on two lines around the middle, turned along the radius in a crowded ring.
function WedgeWord({
  fit,
  x,
  y,
  isPicked,
}: {
  fit: WordFit;
  x: number;
  y: number;
  isPicked: boolean;
}) {
  const firstLineShift = ((fit.lines.length - 1) * LINE_HEIGHT_EM) / 2;
  return (
    <text
      className={isPicked ? 'rbs-wheel-word is-picked' : 'rbs-wheel-word'}
      x={x}
      y={y}
      transform={fit.turn === 0 ? undefined : `rotate(${fit.turn} ${x} ${y})`}
      style={{ fontSize: fit.fontSize }}
      textAnchor="middle"
      dominantBaseline="central"
      aria-hidden
    >
      {fit.lines.map((line, index) => (
        <tspan key={index} x={x} dy={`${index === 0 ? -firstLineShift : LINE_HEIGHT_EM}em`}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

// Colours come from pickers.css: a wedge's fill, its picked and focused looks.
function WedgeView(props: WedgeViewProps) {
  const middle = wedgeMiddle(props.ring, props.index, props.count);
  return (
    <g>
      <path
        ref={props.setElement}
        className={props.isFocused ? 'rbs-wheel-wedge is-focused' : 'rbs-wheel-wedge'}
        d={wedgePath(props.ring, props.index, props.count)}
        role="radio"
        aria-label={props.wedge.word}
        aria-checked={props.isPicked}
        tabIndex={props.isTabStop ? 0 : -1}
        onClick={props.onPick}
        onKeyDown={props.onKeyDown}
        onFocus={() => {
          props.onFocusChange(true);
        }}
        onBlur={() => {
          props.onFocusChange(false);
        }}
      />
      <WedgeWord fit={props.fit} x={middle.x} y={middle.y} isPicked={props.isPicked} />
    </g>
  );
}

type RingViewProps = {
  layout: RingLayout;
  isAlternate: boolean;
  onPick: (key: string) => void;
};

// One ring is one Tab stop, so Tab moves to the next ring; arrows move round its wedges.
function RingView({ layout, isAlternate, onPick }: RingViewProps) {
  const { ring } = layout;
  const pickedIndex = ring.wedges.findIndex((wedge) => wedge.key === ring.picked);
  const roving = useRovingFocus(ring.wedges.length, Math.max(0, pickedIndex));
  const [hasFocus, setHasFocus] = useState(false);
  // Every other ring is a shade darker, so the rings read apart at a glance.
  const className = isAlternate ? 'rbs-wheel-ring is-alternate' : 'rbs-wheel-ring';
  return (
    <g role="radiogroup" aria-label={ring.label} className={className}>
      {layout.wedges.map(({ wedge, fit }, index) => (
        <WedgeView
          key={wedge.key}
          wedge={wedge}
          ring={layout.shape}
          fit={fit}
          index={index}
          count={ring.wedges.length}
          isPicked={wedge.key === ring.picked}
          isFocused={hasFocus && index === roving.focusIndex}
          isTabStop={index === roving.focusIndex}
          setElement={(element) => {
            roving.setElement(index, element);
          }}
          onPick={() => {
            roving.setFocusIndex(index);
            onPick(wedge.key);
          }}
          onKeyDown={(event) => {
            roving.handleKey(event, event.key, () => {
              onPick(wedge.key);
            });
          }}
          onFocusChange={setHasFocus}
        />
      ))}
    </g>
  );
}

/** Rings of wedges around a typed-value box with OK. A wedge previews; OK or Enter in the box commits.
    On a phone the same rings show as lists, which a finger hits more easily than small wedges. */
export function Wheel({ picker, label, rings, startText, onPick, read }: WheelProps) {
  const typed = useTypedValue(picker, startText, read);
  const { measureText } = useContext(PickerWordsContext);
  const isList = useLayoutSize() === 'phone';
  const pick = (ring: number, key: string): void => {
    typed.change(onPick(ring, key));
  };
  if (isList) return <WheelList label={label} rings={rings} typed={typed} onPick={pick} />;
  const layout = layOutWheel(rings, measureText);
  const outerRadius = layout.radius;
  const size = outerRadius * 2;
  // The wheel shrinks to fit a narrow screen, so its sizes are a view box and the middle's inset a percentage.
  const middleInset = `${((outerRadius - MIDDLE_RADIUS_PX) / size) * PERCENT}%`;
  return (
    <div className="rbs-wheel" role="group" aria-label={label} style={{ width: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width="100%" height="100%">
        <circle className="rbs-wheel-hub" cx={outerRadius} cy={outerRadius} r={MIDDLE_RADIUS_PX} />
        {layout.rings.map((ringLayout, index) => (
          <RingView
            key={ringLayout.ring.label}
            layout={ringLayout}
            isAlternate={index % 2 === 1}
            onPick={(key) => {
              pick(index, key);
            }}
          />
        ))}
      </svg>
      <div className="rbs-wheel-middle" style={{ inset: middleInset }}>
        <TypedValueBox typed={typed} />
      </div>
    </div>
  );
}
