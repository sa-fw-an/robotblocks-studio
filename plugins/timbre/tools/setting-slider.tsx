import { useState } from 'react';
import type { ReactNode } from 'react';

type SettingSliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onCommit(value: number): void;
};

/** A slider for one setting. It changes the project once, when the drag or key press ends, so one undo takes it back. */
export function SettingSlider(props: SettingSliderProps): ReactNode {
  const [draft, setDraft] = useState<number | undefined>(undefined);
  const shown = draft ?? props.value;
  const commit = (): void => {
    if (draft !== undefined && draft !== props.value) props.onCommit(draft);
    setDraft(undefined);
  };
  return (
    <label className="timbre-setting">
      <span>{props.label}</span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={shown}
        onChange={(event) => {
          setDraft(Number(event.target.value));
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <output>{shown}</output>
    </label>
  );
}

type SettingChoiceProps = {
  label: string;
  value: string | number;
  choices: readonly { value: string | number; word: string }[];
  onCommit(value: string | number): void;
};

/** A list to pick one setting from, like a filter's kind. Each pick is one change to the project. */
export function SettingChoice(props: SettingChoiceProps): ReactNode {
  return (
    <label className="timbre-setting">
      <span>{props.label}</span>
      <select
        value={String(props.value)}
        onChange={(event) => {
          const picked = props.choices.find(
            (choice) => String(choice.value) === event.target.value,
          );
          if (picked !== undefined) props.onCommit(picked.value);
        }}
      >
        {props.choices.map((choice) => (
          <option key={choice.value} value={String(choice.value)}>
            {choice.word}
          </option>
        ))}
      </select>
    </label>
  );
}
