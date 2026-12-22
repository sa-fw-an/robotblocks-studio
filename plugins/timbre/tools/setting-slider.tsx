import { Dropdown } from '@rbs/plugin-api';
import { useState } from 'react';
import type { ReactNode } from 'react';

type SettingSliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  // The slot holds a plugged block, so the setting can't be moved here, and these words say why.
  pluggedWords?: string | undefined;
  onCommit(value: number): void;
};

function PluggedNote({ words }: { words: string | undefined }): ReactNode {
  if (words === undefined) return null;
  return <span className="timbre-plugged-note">{words}</span>;
}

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
        disabled={props.pluggedWords !== undefined}
        onChange={(event) => {
          setDraft(Number(event.target.value));
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <output>{shown}</output>
      <PluggedNote words={props.pluggedWords} />
    </label>
  );
}

type SettingChoiceProps = {
  label: string;
  value: string | number;
  choices: readonly { value: string | number; word: string }[];
  pluggedWords?: string | undefined;
  onCommit(value: string | number): void;
};

/** A list to pick one setting from, like a filter's kind. Each pick is one change to the project. */
export function SettingChoice(props: SettingChoiceProps): ReactNode {
  return (
    <label className="timbre-setting">
      <span>{props.label}</span>
      <Dropdown
        label={props.label}
        options={props.choices.map((choice) => ({
          value: String(choice.value),
          label: choice.word,
        }))}
        value={String(props.value)}
        isDisabled={props.pluggedWords !== undefined}
        onChange={(value) => {
          const picked = props.choices.find((choice) => String(choice.value) === value);
          if (picked !== undefined) props.onCommit(picked.value);
        }}
      />
      <PluggedNote words={props.pluggedWords} />
    </label>
  );
}
