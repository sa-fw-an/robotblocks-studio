import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { CHORD_NAMES, TONICS } from './chords';
import type { ChordName } from './chords';

type KeyPickerProps = { api: PluginApi; tonic: string; changeTonic: (tonic: string) => void };

/** The list of major keys. The chords stay on their beats: a numeral means the same step in any key. */
export function KeyPicker({ api, tonic, changeTonic }: KeyPickerProps): ReactNode {
  return (
    <label className="rbs-tool-row">
      {api.text.find('key')}
      <select
        value={tonic}
        onChange={(event) => {
          changeTonic(event.target.value);
        }}
      >
        {TONICS.map((name) => (
          <option key={name} value={name}>
            {api.text.find(`keys.${name}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

type ChordButtonsProps = { api: PluginApi; picked: ChordName; pick: (chord: ChordName) => void };

/** A button for each chord: pressing one picks it to place next and plays it. */
export function ChordButtons({ api, picked, pick }: ChordButtonsProps): ReactNode {
  return (
    <div role="group" aria-label={api.text.find('chords')} className="rbs-tool-row">
      {CHORD_NAMES.map((chord) => (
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
