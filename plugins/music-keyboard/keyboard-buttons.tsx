import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { HIGHEST_OCTAVE, LOWEST_OCTAVE } from './key-layout';
import type { MidiState } from './use-midi';

const ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  alignItems: 'center',
};

type ButtonsProps = {
  api: PluginApi;
  octave: number;
  setOctave: (octave: number) => void;
  hasNotes: boolean;
  isPlaying: boolean;
  togglePlay: () => void;
  clear: () => void;
  make: () => void;
};

/** Play, Clear and Make blocks for the recording, then the octave the keys start at. */
export function KeyboardButtons(props: ButtonsProps): ReactNode {
  const { api, octave, hasNotes } = props;
  return (
    <div role="toolbar" aria-label={api.text.find('title')} style={ROW_STYLE}>
      <button
        type="button"
        disabled={!hasNotes}
        aria-pressed={props.isPlaying}
        onClick={props.togglePlay}
      >
        {api.text.find(props.isPlaying ? 'stop' : 'play')}
      </button>
      <button type="button" disabled={!hasNotes} onClick={props.clear}>
        {api.text.find('clear')}
      </button>
      <button type="button" disabled={!hasNotes} onClick={props.make}>
        {api.text.find('makeBlocks')}
      </button>
      <button
        type="button"
        disabled={octave <= LOWEST_OCTAVE}
        onClick={() => {
          props.setOctave(octave - 1);
        }}
      >
        {api.text.find('octaveDown')}
      </button>
      <button
        type="button"
        disabled={octave >= HIGHEST_OCTAVE}
        onClick={() => {
          props.setOctave(octave + 1);
        }}
      >
        {api.text.find('octaveUp')}
      </button>
    </div>
  );
}

/** The MIDI button, when the browser has Web MIDI: it asks for MIDI only when pressed (11 §6.1). */
export function MidiButton({
  api,
  state,
  connect,
}: {
  api: PluginApi;
  state: MidiState;
  connect: () => void;
}) {
  if (state === 'missing') return null;
  return (
    <button type="button" disabled={state !== 'ready'} onClick={connect}>
      {api.text.find(`midi.${state}`)}
    </button>
  );
}
