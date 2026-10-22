import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { WheelProps, WheelRing, WheelWedge } from '@rbs/plugin-api';
import { themeColor } from './picker-styles';
import { useRovingFocus } from './roving-focus';
import { useTypedValue } from './typed-value';
import { TypedValueBox } from './typed-value-box';
import { wedgeMiddle, wedgePath } from './wedge-shape';
import type { Ring } from './wedge-shape';

// Each ring is 56 px deep, more than the 44 px touch minimum (08 §11.2).
const RING_DEPTH_PX = 56;
// The middle holds the typed-value box and OK.
const MIDDLE_RADIUS_PX = 84;
const FOCUS_STROKE_PX = 3;
// On a narrow screen the wheel shrinks to fit, but its rings stay at least 44 px deep (08 §11.2, §13.2).
const SMALLEST_RING_PX = 44;
const SCREEN_MARGIN_PX = 32;

function fitScale(size: number): number {
  const fit = (window.innerWidth - SCREEN_MARGIN_PX) / size;
  return Math.max(SMALLEST_RING_PX / RING_DEPTH_PX, Math.min(1, fit));
}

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

function WedgeView(props: WedgeViewProps) {
  const middle = wedgeMiddle(props.ring, props.index, props.count);
  return (
    <g>
      <path
        ref={props.setElement}
        d={wedgePath(props.ring, props.index, props.count)}
        role="radio"
        aria-label={props.wedge.word}
        aria-checked={props.isPicked}
        tabIndex={props.isTabStop ? 0 : -1}
        fill={themeColor(props.isPicked ? 'accent' : 'bg')}
        stroke={themeColor(props.isFocused ? 'focus' : 'border')}
        strokeWidth={props.isFocused ? FOCUS_STROKE_PX : 1}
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
        x={middle.x}
        y={middle.y}
        textAnchor="middle"
        dominantBaseline="central"
        fill={themeColor('text')}
        pointerEvents="none"
        aria-hidden
      >
        {props.wedge.word}
      </text>
    </g>
  );
}

type RingViewProps = { ring: WheelRing; shape: Ring; onPick: (key: string) => void };

// One ring is one Tab stop, so Tab moves to the next ring; arrows move round its wedges (08 §11.2).
function RingView({ ring, shape, onPick }: RingViewProps) {
  const roving = useRovingFocus(ring.wedges.length, 0);
  const [hasFocus, setHasFocus] = useState(false);
  return (
    <g role="radiogroup" aria-label={ring.label}>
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
  return (
    <div
      className="rbs-wheel"
      role="group"
      aria-label={label}
      style={{ width: size, height: size, zoom: fitScale(size) }}
    >
      <svg width={size} height={size}>
        {rings.map((ring, index) => (
          <RingView
            key={ring.label}
            ring={ring}
            shape={ringShape(index, rings.length)}
            onPick={(key) => {
              typed.change(onPick(index, key));
            }}
          />
        ))}
      </svg>
      <div className="rbs-wheel-middle" style={{ inset: rings.length * RING_DEPTH_PX }}>
        <TypedValueBox typed={typed} />
      </div>
    </div>
  );
}
