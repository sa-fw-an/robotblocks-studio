import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { ExtraKeys } from './extra-keys';
import { KeyboardButtons, MidiButton } from './keyboard-buttons';
import { FIRST_OCTAVE, semitoneOfComputerKey, showPianoKeys } from './key-layout';
import type { PianoKey } from './key-layout';
import { PianoKeys } from './piano-keys';
import { playRecording } from './play-recording';
import { readKeys } from './read-setup';
import { RecordedNotes } from './recorded-notes';
import { recordNotes, recordingBlocks } from './recording';
import type { RecordedNote } from './recording';
import { pitchKey } from './tool-keys';
import type { ToolKey } from './tool-keys';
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
function computerKey(event: KeyboardEvent, keys: readonly PianoKey[]): number | undefined {
  const isTyping = event.target instanceof HTMLInputElement;
  if (isTyping || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return undefined;
  return semitoneOfComputerKey(event.code, keys);
}

/** The tool's key handlers: v3's computer keys play and record like the on-screen keys. */
function computerKeyHandlers(hands: KeyHands, keys: readonly PianoKey[]) {
  return {
    onKeyDown: (event: KeyboardEvent) => {
      const semitone = computerKey(event, keys);
      if (semitone !== undefined) hands.pressKey(pitchKey(semitone));
    },
    onKeyUp: (event: KeyboardEvent) => {
      const semitone = semitoneOfComputerKey(event.code, keys);
      if (semitone !== undefined) hands.releaseKey(pitchKey(semitone));
    },
  };
}

// The pitch, hertz and drum blocks in the tool block's mouth pick the keys, as in v3 (04 §11.4).
function useSetupKeys(api: PluginApi, toolWindow: ToolProps['toolWindow']): ToolKey[] {
  const [setupKeys] = useState(() => {
    const tools = api.services.get<ToolsService>('tools');
    return readKeys(tools.listSetup(api.program.read(), toolWindow.openedFrom));
  });
  return setupKeys;
}

type ShownKeysProps = {
  api: PluginApi;
  setupKeys: readonly ToolKey[];
  pianoKeys: readonly PianoKey[];
  recorder: ReturnType<typeof useRecorder>;
};

/** The piano keys, then the tool block's hertz and drum keys. */
function ShownKeys({ api, setupKeys, pianoKeys, recorder }: ShownKeysProps): ReactNode {
  const held = recorder.heldKeys;
  return (
    <>
      <PianoKeys
        keys={pianoKeys}
        heldKeys={held.flatMap((key) => (key.kind === 'pitch' ? [key.semitone] : []))}
        label={api.text.find('keys')}
        pressKey={(semitone) => {
          recorder.pressKey(pitchKey(semitone));
        }}
        releaseKey={(semitone) => {
          recorder.releaseKey(pitchKey(semitone));
        }}
      />
      <ExtraKeys
        keys={setupKeys.filter((key) => key.kind !== 'pitch')}
        heldKeys={held}
        label={api.text.find('otherKeys')}
        hertzWords={api.text.find('hertzKey')}
        pressKey={recorder.pressKey}
        releaseKey={recorder.releaseKey}
      />
    </>
  );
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
  const setupKeys = useSetupKeys(api, toolWindow);
  const [octave, setOctave] = useState(FIRST_OCTAVE);
  const pianoKeys = showPianoKeys(setupKeys, octave);
  const [bpm, setBpm] = useState(DEFAULT_TEMPO);
  const recorder = useRecorder(api, (hasPresses) => {
    toolWindow.setUnsavedWork(hasPresses);
  });
  const midi = useMidi(recorder);
  const notes = recordNotes(recorder.presses, bpm);
  const playback = usePlayback(api, notes, bpm);
  return (
    <div tabIndex={0} style={TOOL_STYLE} {...computerKeyHandlers(recorder, pianoKeys)}>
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
      <ShownKeys api={api} setupKeys={setupKeys} pianoKeys={pianoKeys} recorder={recorder} />
      <RecordedNotes api={api} notes={notes} />
    </div>
  );
}
