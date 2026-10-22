import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { WheelProps, WheelRing, WheelWedge } from '@rbs/plugin-api';
import { useRovingFocus } from './roving-focus';
import { useTypedValue } from './typed-value';
import { TypedValueBox } from './typed-value-box';
import { wedgeMiddle, wedgePath } from './wedge-shape';
import type { Ring } from './wedge-shape';

// Each ring is 56 px deep, more than the 44 px touch minimum (08 §11.2).
const RING_DEPTH_PX = 56;
// The middle holds the typed-value box and OK.
const MIDDLE_RADIUS_PX = 84;
const PERCENT = 100;

type WedgeViewProps = {
  wedge: WheelWedge;
  ring: Ring;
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

// Colours come from pickers.css: a wedge's fill, its picked and focused looks (09 §8).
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
      <text
        className={props.isPicked ? 'rbs-wheel-word is-picked' : 'rbs-wheel-word'}
        x={middle.x}
        y={middle.y}
        textAnchor="middle"
        dominantBaseline="central"
        aria-hidden
      >
        {props.wedge.word}
      </text>
    </g>
  );
}

type RingViewProps = {
  ring: WheelRing;
  shape: Ring;
  isAlternate: boolean;
  onPick: (key: string) => void;
};

// One ring is one Tab stop, so Tab moves to the next ring; arrows move round its wedges (08 §11.2).
function RingView({ ring, shape, isAlternate, onPick }: RingViewProps) {
  const roving = useRovingFocus(ring.wedges.length, 0);
  const [hasFocus, setHasFocus] = useState(false);
  // Every other ring is a shade darker, so the rings read apart at a glance.
  const className = isAlternate ? 'rbs-wheel-ring is-alternate' : 'rbs-wheel-ring';
  return (
    <g role="radiogroup" aria-label={ring.label} className={className}>
      {ring.wedges.map((wedge, index) => (
        <WedgeView
          key={wedge.key}
          wedge={wedge}
          ring={shape}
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
            roving.handleKey(event, () => {
              onPick(wedge.key);
            });
          }}
          onFocusChange={setHasFocus}
        />
      ))}
    </g>
  );
}

function ringShape(index: number, ringCount: number): Ring {
  const inner = MIDDLE_RADIUS_PX + index * RING_DEPTH_PX;
  return {
    center: MIDDLE_RADIUS_PX + ringCount * RING_DEPTH_PX,
    inner,
    outer: inner + RING_DEPTH_PX,
  };
}

/** Rings of wedges around a typed-value box with OK. A wedge previews; OK or Enter in the box commits (08 §11.2). */
export function Wheel({ picker, label, rings, startText, onPick, read }: WheelProps) {
  const typed = useTypedValue(picker, startText, read);
  const outerRadius = MIDDLE_RADIUS_PX + rings.length * RING_DEPTH_PX;
  const size = outerRadius * 2;
  // The wheel shrinks to fit a narrow screen, so its sizes are a view box and the middle's inset a percentage.
  const middleInset = `${((rings.length * RING_DEPTH_PX) / size) * PERCENT}%`;
  return (
    <div className="rbs-wheel" role="group" aria-label={label} style={{ width: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width="100%" height="100%">
        <circle className="rbs-wheel-hub" cx={outerRadius} cy={outerRadius} r={MIDDLE_RADIUS_PX} />
        {rings.map((ring, index) => (
          <RingView
            key={ring.label}
            ring={ring}
            shape={ringShape(index, rings.length)}
            isAlternate={index % 2 === 1}
            onPick={(key) => {
              typed.change(onPick(index, key));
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
