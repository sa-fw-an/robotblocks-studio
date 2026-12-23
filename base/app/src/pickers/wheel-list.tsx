import { useId } from 'react';
import type { WheelRing } from '@rbs/plugin-api';
import { keyAsLeftToRight } from '../reading-direction';
import { useRovingFocus } from './roving-focus';
import type { TypedValue } from './typed-value';
import { TypedValueBox } from './typed-value-box';

type RingListProps = { ring: WheelRing; onPick: (key: string) => void };

// One ring as a group of choices under its label. Like a ring, it is one Tab stop and arrows move along it.
function RingList({ ring, onPick }: RingListProps) {
  const labelId = useId();
  const pickedIndex = ring.wedges.findIndex((wedge) => wedge.key === ring.picked);
  const roving = useRovingFocus(ring.wedges.length, Math.max(0, pickedIndex));
  return (
    <div role="radiogroup" aria-labelledby={labelId} className="rbs-wheel-list-ring">
      <p id={labelId} className="rbs-wheel-list-label">
        {ring.label}
      </p>
      {ring.wedges.map((wedge, index) => {
        const isPicked = wedge.key === ring.picked;
        const pick = (): void => {
          roving.setFocusIndex(index);
          onPick(wedge.key);
        };
        return (
          <button
            key={wedge.key}
            ref={(element) => {
              roving.setElement(index, element);
            }}
            type="button"
            role="radio"
            aria-checked={isPicked}
            tabIndex={index === roving.focusIndex ? 0 : -1}
            className={isPicked ? 'rbs-picker-button is-picked' : 'rbs-picker-button'}
            onClick={pick}
            onKeyDown={(event) => {
              roving.handleKey(event, keyAsLeftToRight(event), pick);
            }}
          >
            {wedge.word}
          </button>
        );
      })}
    </div>
  );
}

type WheelListProps = {
  label: string;
  rings: readonly WheelRing[];
  typed: TypedValue;
  onPick: (ring: number, key: string) => void;
};

/** The Wheel's List mode, for a phone: the same choices, ring by ring, as rows of buttons, then the typed-value box. */
export function WheelList({ label, rings, typed, onPick }: WheelListProps) {
  return (
    <div className="rbs-wheel-list" role="group" aria-label={label}>
      {rings.map((ring, index) => (
        <RingList
          key={ring.label}
          ring={ring}
          onPick={(key) => {
            onPick(index, key);
          }}
        />
      ))}
      <TypedValueBox typed={typed} />
    </div>
  );
}
