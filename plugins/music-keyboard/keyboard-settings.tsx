import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { HIGHEST_OCTAVE, LOWEST_OCTAVE } from './key-layout';
import { InstrumentPicker } from './instrument-picker';
import { HIGHEST_TEMPO, LOWEST_TEMPO, isTempo } from './tempo-limits';
import type { MidiState } from './use-midi';

type SettingsProps = {
  api: PluginApi;
  bpm: number;
  setBpm: (bpm: number) => void;
  instrument: string;
  setInstrument: (instrument: string) => void;
  addRest: () => void;
  octave: number;
  setOctave: (octave: number) => void;
  midiState: MidiState;
  connectMidi: () => void;
  isMetronomeOn: boolean;
  toggleMetronome: () => void;
  isAddingKey: boolean;
  toggleAddKey: () => void;
};

type ToggleProps = { words: string; icon: 'metronome' | 'plus'; isOn: boolean; toggle: () => void };

// A button that stays pressed while its part is on, like the metronome.
function ToggleButton({ words, icon, isOn, toggle }: ToggleProps): ReactNode {
  return (
    <button
      type="button"
      className="rbs-tool-toggle music-keyboard-toggle"
      aria-pressed={isOn}
      onClick={toggle}
    >
      <Icon name={icon} />
      {words}
    </button>
  );
}

// The typed tempo counts when the box is left or Enter is pressed, so typing 120 doesn't stop at 1.
function TempoBox({ api, bpm, setBpm }: SettingsProps): ReactNode {
  const takeTyped = (box: HTMLInputElement) => {
    const typed = Number(box.value);
    if (isTempo(typed)) setBpm(typed);
    else box.value = String(bpm);
  };
  return (
    <label className="music-keyboard-field">
      {api.text.find('tempo')}
      <input
        type="number"
        min={LOWEST_TEMPO}
        max={HIGHEST_TEMPO}
        defaultValue={bpm}
        onBlur={(event) => {
          takeTyped(event.currentTarget);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') takeTyped(event.currentTarget);
        }}
      />
    </label>
  );
}

/** The octave the keys start at, with a button each side to move it down or up. */
function OctaveStepper({ api, octave, setOctave }: SettingsProps): ReactNode {
  const words = api.text.find('octave').replace('{octave}', String(octave));
  return (
    <div role="group" aria-label={words} className="music-keyboard-octave">
      <button
        type="button"
        aria-label={api.text.find('octaveDown')}
        data-tip={api.text.find('octaveDown')}
        disabled={octave <= LOWEST_OCTAVE}
        onClick={() => {
          setOctave(octave - 1);
        }}
      >
        <Icon name="minus" />
      </button>
      <span aria-hidden="true">{words}</span>
      <button
        type="button"
        aria-label={api.text.find('octaveUp')}
        data-tip={api.text.find('octaveUp')}
        disabled={octave >= HIGHEST_OCTAVE}
        onClick={() => {
          setOctave(octave + 1);
        }}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}

// The MIDI button shows only where the browser has Web MIDI, and asks for MIDI only when pressed.
function MidiButton({ api, midiState, connectMidi }: SettingsProps): ReactNode {
  if (midiState === 'missing') return null;
  return (
    <button type="button" disabled={midiState === 'connected'} onClick={connectMidi}>
      {api.text.find(`midi.${midiState}`)}
    </button>
  );
}

/** The keyboard's settings above its keys: the tempo it records at, the instrument, the metronome, its octave, adding a key or a rest, and MIDI. */
export function KeyboardSettings(props: SettingsProps): ReactNode {
  const { api } = props;
  return (
    <div className="music-keyboard-settings">
      <InstrumentPicker {...props} />
      <TempoBox {...props} />
      <ToggleButton
        words={api.text.find('metronome')}
        icon="metronome"
        isOn={props.isMetronomeOn}
        toggle={props.toggleMetronome}
      />
      <OctaveStepper {...props} />
      <ToggleButton
        words={api.text.find('addKey.title')}
        icon="plus"
        isOn={props.isAddingKey}
        toggle={props.toggleAddKey}
      />
      <button type="button" aria-keyshortcuts="Z" onClick={props.addRest}>
        {api.text.find('restKey')}
      </button>
      <MidiButton {...props} />
    </div>
  );
}
