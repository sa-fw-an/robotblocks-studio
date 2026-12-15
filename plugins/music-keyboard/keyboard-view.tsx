import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, FocusEvent, KeyboardEvent, ReactNode } from 'react';
import type { BlockId, PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService, MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';
import type { ToolsService } from '../tools/services';
import { ExtraKeys } from './extra-keys';
import { KeyboardButtons, MidiButton } from './keyboard-buttons';
import { FIRST_OCTAVE, semitoneOfComputerKey, showPianoKeys } from './key-layout';
import type { PianoKey } from './key-layout';
import { PianoKeys } from './piano-keys';
import { recordingSteps } from './play-recording';
import { readInstrument, readKeys } from './read-setup';
import { RecordedNotes } from './recorded-notes';
import { recordingBlocks } from './recording';
import type { RecordedNote } from './recording';
import { pitchKey } from './tool-keys';
import type { ToolKey } from './tool-keys';
import { useMidi } from './use-midi';
import type { KeyHands } from './use-midi';
import { useKeyboardNotes } from './use-keyboard-notes';
import { keySound } from './key-sounds';
import type { useRecorder } from './use-recorder';

// The whole tool takes the computer keys, so it is focusable, but only its keys show the focus.
const NO_OUTLINE_STYLE: CSSProperties = { outline: 'none' };
const LOWEST_TEMPO = 30;
const HIGHEST_TEMPO = 1000;

/** What the tool block's mouth sets up: the keys, and the instrument they play, if it names one. */
type Setup = { keys: ToolKey[]; instrument: string | undefined };

/** What a recording writes: its notes, at this tempo, on this instrument if the setup names one. */
type Recording = { notes: readonly RecordedNote[]; bpm: number; instrument: string | undefined };

/** Writes the recording as blocks in one edit step, so one undo takes it back. */
function makeKeyboardBlocks(
  api: PluginApi,
  { notes, bpm, instrument }: Recording,
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  // The new stack can go anywhere, so its pitches are spelled for the project's key setting.
  const key = api.services.get<MusicKeyService>('music.key');
  const step = tools.addStackStep(
    api.program.read(),
    recordingBlocks(notes, bpm, (semitones) => key.spellInProjectKey(semitones), instrument),
    'music-keyboard.steps.makeNotes',
    toolBlock,
  );
  api.program.apply(step);
}

// Computer keys play only while the tool has focus, never while typing in its tempo box.
function computerKey(event: KeyboardEvent, keys: readonly PianoKey[]): number | undefined {
  const isTyping = event.target instanceof HTMLInputElement;
  if (isTyping || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return undefined;
  return semitoneOfComputerKey(event.code, keys);
}

/** The tool's key handlers: the computer keys play and record like the on-screen keys. */
function useComputerKeys(hands: KeyHands, keys: readonly PianoKey[]) {
  // The key each computer key played, by its place, so letting go after an octave change lets go of that one.
  const playedByCode = useRef(new Map<string, ToolKey>());
  return {
    onKeyDown: (event: KeyboardEvent) => {
      const semitone = computerKey(event, keys);
      if (semitone === undefined || playedByCode.current.has(event.code)) return;
      playedByCode.current.set(event.code, pitchKey(semitone));
      hands.pressKey(pitchKey(semitone));
    },
    onKeyUp: (event: KeyboardEvent) => {
      const played = playedByCode.current.get(event.code);
      if (played === undefined) return;
      playedByCode.current.delete(event.code);
      hands.releaseKey(played);
    },
    // A key let go after focus leaves the tool sends it no key up, so its keys are let go now.
    onBlur: (event: FocusEvent) => {
      if (event.currentTarget.contains(event.relatedTarget)) return;
      for (const played of playedByCode.current.values()) hands.releaseKey(played);
      playedByCode.current.clear();
    },
  };
}

// The pitch, hertz and drum blocks in the tool block's mouth pick the keys, and a set-instrument their sound.
function useSetup(api: PluginApi, toolWindow: ToolProps['toolWindow']): Setup {
  const [setup] = useState(() => {
    const tools = api.services.get<ToolsService>('tools');
    const pitches = api.services.get<MusicPitchesService>('music.pitches');
    const found = tools.listSetup(api.program.read(), toolWindow.openedFrom);
    return { keys: readKeys(found, pitches), instrument: readInstrument(found) };
  });
  return setup;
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
  const musicKey = api.services.get<MusicKeyService>('music.key');
  // The key names draw again as soon as the project's key changes.
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  return (
    <>
      <PianoKeys
        keys={pianoKeys}
        heldKeys={held.flatMap((key) => (key.kind === 'pitch' ? [key.semitone] : []))}
        label={api.text.find('keys')}
        musicKey={musicKey}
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
        musicKey={musicKey}
        pressKey={recorder.pressKey}
        releaseKey={recorder.releaseKey}
      />
    </>
  );
}

/** Playing the recording back: whether it plays, and a press that starts or stops it. */
function usePlayback(api: PluginApi, notes: readonly RecordedNote[], bpm: number, setup: Setup) {
  const [isPlaying, setIsPlaying] = useState(false);
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stop.current?.(), []);
  const togglePlay = () => {
    if (stop.current !== undefined) {
      stop.current();
      return;
    }
    setIsPlaying(true);
    const soundOf = (key: ToolKey, seconds: number) =>
      keySound(api, key, seconds, setup.instrument);
    const steps = recordingSteps(soundOf, notes, bpm);
    stop.current = api.services.get<SoundService>('sound').playPreview(steps, (step) => {
      if (step !== undefined) return;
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
    <label className="rbs-tool-row">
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
  const setup = useSetup(api, toolWindow);
  const setupKeys = setup.keys;
  const [octave, setOctave] = useState(FIRST_OCTAVE);
  const pianoKeys = showPianoKeys(setupKeys, octave);
  // The keyboard starts at the project's tempo; recorded lengths are read at the tempo in the box.
  const [bpm, setBpm] = useState(() =>
    api.services.get<MusicTempoService>('music.tempo').projectTempo(),
  );
  const { recorder, notes, edit, clear } = useKeyboardNotes(api, toolWindow, bpm, setup.instrument);
  const midi = useMidi(recorder);
  const computerKeys = useComputerKeys(recorder, pianoKeys);
  const playback = usePlayback(api, notes, bpm, setup);
  return (
    <div tabIndex={0} className="rbs-tool-stack" style={NO_OUTLINE_STYLE} {...computerKeys}>
      <KeyboardButtons
        api={api}
        octave={octave}
        setOctave={setOctave}
        hasNotes={notes.length > 0}
        isPlaying={playback.isPlaying}
        togglePlay={playback.togglePlay}
        clear={clear}
        make={() => {
          const recording = { notes, bpm, instrument: setup.instrument };
          makeKeyboardBlocks(api, recording, toolWindow.openedFrom);
          toolWindow.setUnsavedWork(false);
        }}
      />
      <div className="rbs-tool-row">
        <TempoBox api={api} bpm={bpm} setBpm={setBpm} />
        <MidiButton api={api} state={midi.state} connect={() => void midi.connect()} />
      </div>
      <ShownKeys api={api} setupKeys={setupKeys} pianoKeys={pianoKeys} recorder={recorder} />
      <RecordedNotes api={api} notes={notes} edit={edit} />
    </div>
  );
}
