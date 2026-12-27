import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

const HIGHEST = 100;

/** What a tool's slider from 0 to 100 shows, and what it tells while it moves. */
export type ToolSliderProps = {
  // Its name for screen readers.
  label: string;
  // The id of the element that says more about it.
  describedBy?: string;
  value: number;
  // Each move of a drag, to try the value without saving it.
  onDrag: (value: number) => void;
  // Once, when a drag ends on a new value, so one undo takes it back.
  onSave: (value: number) => void;
  // A drag ended where it began, or the slider left the page in the middle of one.
  onCancel: () => void;
};

function useDrag({ value, onDrag, onSave, onCancel }: ToolSliderProps) {
  const [dragged, setDragged] = useState<number>();
  const cancel = useRef(onCancel);
  cancel.current = onCancel;
  useEffect(
    () => () => {
      cancel.current();
    },
    [],
  );
  const move = (moved: number): void => {
    setDragged(moved);
    onDrag(moved);
  };
  const finish = (): void => {
    if (dragged === undefined) return;
    if (dragged === value) onCancel();
    else onSave(dragged);
    setDragged(undefined);
  };
  return { shown: Math.round(dragged ?? value), move, finish };
}

/** A slider from 0 to 100 and its number. A drag is told as it moves, and saved once, when it ends. */
export function ToolSlider(props: ToolSliderProps): ReactNode {
  const { shown, move, finish } = useDrag(props);
  return (
    <div className="rbs-tool-slider">
      <input
        type="range"
        className="rbs-tool-slider-track"
        aria-label={props.label}
        aria-describedby={props.describedBy}
        aria-valuetext={`${String(shown)}%`}
        min={0}
        max={HIGHEST}
        value={shown}
        onChange={(event) => {
          move(Number(event.target.value));
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onKeyUp={finish}
        onBlur={finish}
      />
      <span className="rbs-tool-slider-number" aria-hidden="true">
        {shown}
      </span>
    </div>
  );
}
