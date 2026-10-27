import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { KeyboardButtons, MidiButton } from './keyboard-buttons';
import { FIRST_OCTAVE, semitoneOfComputerKey } from './key-layout';
import { PianoKeys } from './piano-keys';
import { playRecording } from './play-recording';
import { RecordedNotes } from './recorded-notes';
import { recordNotes, recordingBlocks } from './recording';
import type { RecordedNote } from './recording';
import { useMidi } from './use-midi';
import type { KeyHands } from './use-midi';
import { useRecorder } from './use-recorder';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 12, padding: 12, outline: 'none' };
const ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  alignItems: 'center',
};
// v3's keyboard starts at the project's tempo, 90 by default; recorded lengths are read at this tempo.
const DEFAULT_TEMPO = 90;
const LOWEST_TEMPO = 30;
const HIGHEST_TEMPO = 1000;

/** Writes the recording as blocks in one edit step, so one undo takes it back (05 §4.3). */
function makeKeyboardBlocks(api: PluginApi, notes: readonly RecordedNote[], bpm: number): void {
  const tools = api.services.get<ToolsService>('tools');
  const step = tools.addStackStep(
    api.program.read(),
    recordingBlocks(notes, bpm),
    'music-keyboard.steps.makeNotes',
  );
  api.program.apply(step);
}

// Computer keys play only while the tool has focus, never while typing in its tempo box.
function computerKey(event: KeyboardEvent, octave: number): number | undefined {
  const isTyping = event.target instanceof HTMLInputElement;
  if (isTyping || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return undefined;
  return semitoneOfComputerKey(event.code, octave);
}

/** The tool's key handlers: v3's computer keys play and record like the on-screen keys. */
function computerKeyHandlers(hands: KeyHands, octave: number) {
  return {
    onKeyDown: (event: KeyboardEvent) => {
      const semitone = computerKey(event, octave);
      if (semitone !== undefined) hands.pressKey(semitone);
    },
    onKeyUp: (event: KeyboardEvent) => {
      const semitone = semitoneOfComputerKey(event.code, octave);
      if (semitone !== undefined) hands.releaseKey(semitone);
    },
  };
}

/** Playing the recording back: whether it plays, and a press that starts or stops it. */
function usePlayback(api: PluginApi, notes: readonly RecordedNote[], bpm: number) {
  const [isPlaying, setIsPlaying] = useState(false);
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stop.current?.(), []);
  const togglePlay = () => {
    if (stop.current !== undefined) {
      stop.current();
      return;
    }
    setIsPlaying(true);
    stop.current = playRecording(api, notes, bpm, () => {
      stop.current = undefined;
      setIsPlaying(false);
    });
  };
  return { isPlaying, togglePlay };
}

function TempoBox({
  api,
  bpm,
  setBpm,
}: {
  api: PluginApi;
  bpm: number;
  setBpm: (bpm: number) => void;
}) {
  return (
    <label style={ROW_STYLE}>
      {api.text.find('tempo')}
      <input
        type="number"
        min={LOWEST_TEMPO}
        max={HIGHEST_TEMPO}
        value={bpm}
        style={{ width: '6em' }}
        onChange={(event) => {
          const typed = Number(event.target.value);
          if (typed >= LOWEST_TEMPO && typed <= HIGHEST_TEMPO) setBpm(typed);
        }}
      />
    </label>
  );
}

/** The Music Keyboard tool: play keys on screen, on the computer keys or on a MIDI keyboard, and record them into note blocks. */
export function KeyboardView({ api, toolWindow }: ToolProps): ReactNode {
  const [octave, setOctave] = useState(FIRST_OCTAVE);
  const [bpm, setBpm] = useState(DEFAULT_TEMPO);
  const recorder = useRecorder(api, (hasPresses) => {
    toolWindow.setUnsavedWork(hasPresses);
  });
  const midi = useMidi(recorder);
  const notes = recordNotes(recorder.presses, bpm);
  const playback = usePlayback(api, notes, bpm);
  return (
    <div tabIndex={0} style={TOOL_STYLE} {...computerKeyHandlers(recorder, octave)}>
      <KeyboardButtons
        api={api}
        octave={octave}
        setOctave={setOctave}
        hasNotes={notes.length > 0}
        isPlaying={playback.isPlaying}
        togglePlay={playback.togglePlay}
        clear={recorder.clear}
        make={() => {
          makeKeyboardBlocks(api, notes, bpm);
          toolWindow.setUnsavedWork(false);
        }}
      />
      <div style={ROW_STYLE}>
        <TempoBox api={api} bpm={bpm} setBpm={setBpm} />
        <MidiButton api={api} state={midi.state} connect={() => void midi.connect()} />
      </div>
      <PianoKeys
        octave={octave}
        heldKeys={recorder.heldKeys}
        label={api.text.find('keys')}
        pressKey={recorder.pressKey}
        releaseKey={recorder.releaseKey}
      />
      <RecordedNotes api={api} notes={notes} />
    </div>
  );
}
