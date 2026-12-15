import type { ReactNode } from 'react';

// One choice of a segmented switch: its value and its words.
type Segment<Value extends string> = { value: Value; words: string };

type SegmentedProps<Value extends string> = {
  label: string;
  segments: readonly Segment<Value>[];
  chosen: Value;
  choose: (value: Value) => void;
};

/** Two or three pressed-or-not buttons in one box, like Explore and My projects. The keyboard reaches each one with Tab. */
export function Segmented<Value extends string>({
  label,
  segments,
  chosen,
  choose,
}: SegmentedProps<Value>): ReactNode {
  return (
    <div className="planet-segmented" role="group" aria-label={label}>
      {segments.map((segment) => (
        <button
          key={segment.value}
          type="button"
          aria-pressed={segment.value === chosen}
          onClick={() => {
            choose(segment.value);
          }}
        >
          {segment.words}
        </button>
      ))}
    </div>
  );
}
