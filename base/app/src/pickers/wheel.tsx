import { useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { themeColor } from './picker-styles';
import { useRovingFocus } from './roving-focus';
import { wedgeMiddle, wedgePath } from './wedge-shape';
import type { Ring } from './wedge-shape';

/** One wedge on the wheel: a key for React and the word it shows and is read out as. */
type Wedge = { key: string; word: string };

type WheelProps = {
  label: string;
  wedges: readonly Wedge[];
  pickedKey: string | undefined;
  onPick: (key: string) => void;
  // The middle of the wheel, which holds the typed-value box and OK (08 §11.2).
  children: ReactNode;
};

// The ring is 56 px deep, more than the 44 px touch minimum (08 §11.2).
const RING: Ring = { center: 140, inner: 84, outer: 140 };
const WHEEL_SIZE_PX = RING.center * 2;
const FOCUS_STROKE_PX = 3;

const WHEEL_STYLE: CSSProperties = {
  position: 'relative',
  width: WHEEL_SIZE_PX,
  height: WHEEL_SIZE_PX,
};
const MIDDLE_STYLE: CSSProperties = {
  position: 'absolute',
  inset: RING.center - RING.inner,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

type WedgeViewProps = {
  wedge: Wedge;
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
  const middle = wedgeMiddle(RING, props.index, props.count);
  return (
    <g>
      <path
        ref={props.setElement}
        d={wedgePath(RING, props.index, props.count)}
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

/** A ring of wedges around a middle. Arrows move between wedges, Enter or a tap picks one (08 §11.2). */
export function Wheel({ label, wedges, pickedKey, onPick, children }: WheelProps) {
  const roving = useRovingFocus(wedges.length, 0);
  const [hasFocus, setHasFocus] = useState(false);
  return (
    <div style={WHEEL_STYLE}>
      <svg width={WHEEL_SIZE_PX} height={WHEEL_SIZE_PX} role="radiogroup" aria-label={label}>
        {wedges.map((wedge, index) => (
          <WedgeView
            key={wedge.key}
            wedge={wedge}
            index={index}
            count={wedges.length}
            isPicked={wedge.key === pickedKey}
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
      </svg>
      <div style={MIDDLE_STYLE}>{children}</div>
    </div>
  );
}
