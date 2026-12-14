import type { ReactNode } from 'react';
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
  return (
    <label className="rbs-tool-row">
      {api.text.find('key')}
      <select
        value={keyValue(chosen)}
        onChange={(event) => {
          const key = KEYS.find((known) => keyValue(known) === event.target.value);
          if (key !== undefined) changeKey(key);
        }}
      >
        {KEYS.map((key) => (
          <option key={keyValue(key)} value={keyValue(key)}>
            {api.text.find(`keys.${key.mode}.${key.tonic}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

type BeatsPickerProps = {
  api: PluginApi;
  chosen: number;
  change: (beatsPerBar: number) => void;
};

/** The list of how many beats make a bar: 2, 3, 4 or 6. */
export function BeatsPicker({ api, chosen, change }: BeatsPickerProps): ReactNode {
  return (
    <label className="rbs-tool-row">
      {api.text.find('beatsPerBar')}
      <select
        value={chosen}
        onChange={(event) => {
          change(Number(event.target.value));
        }}
      >
        {BEAT_CHOICES.map((choice) => (
          <option key={choice} value={choice}>
            {choice}
          </option>
        ))}
      </select>
    </label>
  );
}

type FamousPickerProps = { api: PluginApi; fill: (famous: FamousProgression) => void };

/** The list of famous progressions: picking one fills the beats with it. The list then shows its first line again. */
export function FamousPicker({ api, fill }: FamousPickerProps): ReactNode {
  return (
    <label className="rbs-tool-row">
      {api.text.find('famous')}
      <select
        value=""
        onChange={(event) => {
          const famous = FAMOUS_PROGRESSIONS.find((known) => known.name === event.target.value);
          if (famous !== undefined) fill(famous);
        }}
      >
        <option value="">{api.text.find('pickFamous')}</option>
        {FAMOUS_PROGRESSIONS.map((famous) => (
          <option key={famous.name} value={famous.name}>
            {api.text.find(`famousProgressions.${famous.name}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

type ChordButtonsProps = {
  api: PluginApi;
  mode: Mode;
  picked: ChordName;
  pick: (chord: ChordName) => void;
};

/** A button for each chord of the key's mode: pressing one picks it to place next and plays it. */
export function ChordButtons({ api, mode, picked, pick }: ChordButtonsProps): ReactNode {
  return (
    <div role="group" aria-label={api.text.find('chords')} className="rbs-tool-row">
      {chordNames(mode).map((chord) => (
        <button
          key={chord}
          type="button"
          aria-pressed={chord === picked}
          onClick={() => {
            pick(chord);
          }}
        >
          {api.text.find(`chordNames.${chord}`)}
        </button>
      ))}
    </div>
  );
}
