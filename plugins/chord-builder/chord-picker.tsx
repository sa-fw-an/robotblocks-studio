import type { ReactNode } from 'react';
import { Dropdown, ToolChoices } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { chordNames } from './chords';
import type { ChordName, Mode } from './chords';
import { FAMOUS_PROGRESSIONS } from './famous-progressions';
import type { FamousProgression } from './famous-progressions';
import { KEYS } from './keys';
import { BEAT_CHOICES } from './progression';
import type { Key } from './keys';

// A key as one option value, like `minor F#`.
function keyValue(key: Key): string {
  return `${key.mode} ${key.tonic}`;
}

type KeyPickerProps = { api: PluginApi; chosen: Key; changeKey: (key: Key) => void };

/** The list of keys in every mode. The chords stay on their steps: a numeral means the same step in any key. */
export function KeyPicker({ api, chosen, changeKey }: KeyPickerProps): ReactNode {
  const label = api.text.find('key');
  return (
    <label className="rbs-tool-field">
      {label}
      <Dropdown
        label={label}
        options={KEYS.map((key) => ({
          value: keyValue(key),
          label: api.text.find(`keys.${key.mode}.${key.tonic}`),
        }))}
        value={keyValue(chosen)}
        onChange={(value) => {
          const key = KEYS.find((known) => keyValue(known) === value);
          if (key !== undefined) changeKey(key);
        }}
      />
    </label>
  );
}

type BeatsPickerProps = {
  api: PluginApi;
  chosen: number;
  change: (beatsPerBar: number) => void;
};

/** Chips for how many beats make a bar: 2, 3, 4 or 6. */
export function BeatsPicker({ api, chosen, change }: BeatsPickerProps): ReactNode {
  const label = api.text.find('beatsPerBar');
  return (
    <div className="rbs-tool-field chord-builder-beats">
      <span aria-hidden="true">{label}</span>
      <ToolChoices
        label={label}
        choices={BEAT_CHOICES.map((choice) => ({ value: String(choice), label: String(choice) }))}
        chosen={String(chosen)}
        onChoose={(value) => {
          change(Number(value));
        }}
      />
    </div>
  );
}

type FamousPickerProps = { api: PluginApi; fill: (famous: FamousProgression) => void };

/** The list of famous progressions: picking one fills the beats with it. The list then shows its first line again. */
export function FamousPicker({ api, fill }: FamousPickerProps): ReactNode {
  const label = api.text.find('famous');
  const options = FAMOUS_PROGRESSIONS.map((famous) => ({
    value: famous.name,
    label: api.text.find(`famousProgressions.${famous.name}`),
  }));
  return (
    <label className="rbs-tool-field">
      {label}
      <Dropdown
        label={label}
        options={[{ value: '', label: api.text.find('pickFamous') }, ...options]}
        value=""
        onChange={(value) => {
          const famous = FAMOUS_PROGRESSIONS.find((known) => known.name === value);
          if (famous !== undefined) fill(famous);
        }}
      />
    </label>
  );
}

type ChordButtonsProps = {
  api: PluginApi;
  mode: Mode;
  picked: ChordName;
  pick: (chord: ChordName) => void;
};

/** A chip for each chord of the key's mode: pressing one picks it to place next and plays it. */
export function ChordButtons({ api, mode, picked, pick }: ChordButtonsProps): ReactNode {
  const label = api.text.find('chords');
  return (
    <div className="rbs-tool-field chord-builder-chords">
      <span aria-hidden="true">{label}</span>
      <ToolChoices
        label={label}
        choices={chordNames(mode).map((chord) => ({
          value: chord,
          label: api.text.find(`chordNames.${chord}`),
        }))}
        chosen={picked}
        onChoose={pick}
      />
    </div>
  );
}
