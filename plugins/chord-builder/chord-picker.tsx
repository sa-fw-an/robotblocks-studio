import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { chordNames } from './chords';
import type { ChordName, Mode } from './chords';
import { KEYS } from './keys';
import type { Key } from './keys';

// A key as one option value, like `minor F#`.
function keyValue(key: Key): string {
  return `${key.mode} ${key.tonic}`;
}

type KeyPickerProps = { api: PluginApi; chosen: Key; changeKey: (key: Key) => void };

/** The list of major and minor keys. The chords stay on their steps: a numeral means the same step in any key. */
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
