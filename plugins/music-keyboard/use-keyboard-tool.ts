import { useState } from 'react';
import { useToolPlayer } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';
import type { ToolsService } from '../tools/services';
import type { Recording } from './keyboard-actions';
import { FIRST_OCTAVE, showPianoKeys, withAddedPianoKeys } from './key-layout';
import { DEFAULT_INSTRUMENT, listDrums } from './key-sounds';
import { readInstrument, readKeys, readTempo } from './read-setup';
import { restoreInstrument, restoreTempo } from './saved-notes';
import { keyId } from './tool-keys';
import type { KeyHands, ToolKey } from './tool-keys';
import { useComputerKeys } from './use-computer-keys';
import { useKeyboardNotes } from './use-keyboard-notes';
import { useMetronome } from './use-metronome';
import { useMidi } from './use-midi';

/** What the tool block's mouth sets up: the keys, and the instrument and tempo they play at, if it names them. */
type Setup = { keys: ToolKey[]; instrument: string | undefined; tempo: number | undefined };

// Drums are an optional need: with the plugin off there is no drum to hear or write, so its keys are left out.
// Asked at each draw, as the plugin can be switched while the tool is open.
function withoutMissingDrums(api: PluginApi, keys: readonly ToolKey[]): ToolKey[] {
  const hasDrums = listDrums(api).length > 0;
  return keys.filter((key) => hasDrums || key.kind !== 'drum');
}

// The pitch, hertz and drum blocks in the tool block's mouth pick the keys, a set-instrument their sound and a set-tempo their tempo.
function useSetup(api: PluginApi, toolWindow: ToolProps['toolWindow']): Setup {
  const [setup] = useState(() => {
    const tools = api.services.get<ToolsService>('tools');
    const pitches = api.services.get<MusicPitchesService>('music.pitches');
    const { isTempo } = api.services.get<MusicTempoService>('music.tempo');
    const found = tools.listSetup(api.program.read(), toolWindow.openedFrom);
    return {
      keys: readKeys(found, pitches),
      instrument: readInstrument(found),
      tempo: readTempo(found, isTempo),
    };
  });
  return setup;
}

// The hertz and drum keys: the tool block's own, then those added in the tool, each key once.
function listExtraKeys(setupKeys: readonly ToolKey[], added: readonly ToolKey[]): ToolKey[] {
  const extra = [...setupKeys, ...added].filter((key) => key.kind !== 'pitch');
  return extra.filter(
    (key, index) => extra.findIndex((other) => keyId(other) === keyId(key)) === index,
  );
}

// The tempo, starting at the mouth's, else the project's, and the instrument: the one picked in the tool, else the mouth's, else the default.
function useKeyboardSound({ api, toolWindow }: ToolProps, setup: Setup) {
  const { savedWork } = toolWindow;
  const tempo = api.services.get<MusicTempoService>('music.tempo');
  const [bpm, setBpm] = useState(
    () => restoreTempo(savedWork, tempo.isTempo) ?? setup.tempo ?? tempo.projectTempo(),
  );
  const [picked, setPicked] = useState(() =>
    restoreInstrument(savedWork, api.services.get<SoundService>('sound').listTunedInstruments()),
  );
  const instrument = picked ?? setup.instrument ?? DEFAULT_INSTRUMENT;
  return { bpm, setBpm, picked, setPicked, instrument };
}

const MILLISECONDS_PER_MINUTE = 60_000;

// A screen reader's press has no end, so the key is let go after one beat, which records a quarter note.
function makeTapKey({ pressKey, releaseKey }: KeyHands, bpm: number) {
  return (key: ToolKey) => {
    pressKey(key);
    setTimeout(() => {
      releaseKey(key);
    }, MILLISECONDS_PER_MINUTE / bpm);
  };
}

/** Everything the Music Keyboard tool keeps: its keys, sound, octave, notes, playback, metronome and MIDI. */
export function useKeyboardTool(api: PluginApi, toolWindow: ToolProps['toolWindow']) {
  const setup = useSetup(api, toolWindow);
  const [octave, setOctave] = useState(FIRST_OCTAVE);
  const sound = useKeyboardSound({ api, toolWindow }, setup);
  const { bpm, instrument } = sound;
  const [isAddingKey, setIsAddingKey] = useState(false);
  const notes = useKeyboardNotes(api, toolWindow, sound);
  const { recorder, replace } = notes;
  const setupKeys = withoutMissingDrums(api, setup.keys);
  const addedKeys = withoutMissingDrums(api, notes.addedKeys);
  const pianoKeys = withAddedPianoKeys(showPianoKeys(setupKeys, octave), addedKeys);
  const written = sound.picked ?? setup.instrument;
  const recording: Recording = { notes: notes.notes, bpm, instrument: written };
  return {
    ...{ octave, setOctave, bpm, setBpm: sound.setBpm, isAddingKey, notes, pianoKeys, recording },
    instrument,
    setInstrument: sound.setPicked,
    addRest: notes.rest,
    toggleAddKey: () => {
      setIsAddingKey(!isAddingKey);
    },
    heldKeys: recorder.heldKeys,
    hands: { ...recorder, tapKey: makeTapKey(recorder, bpm) },
    extraKeys: listExtraKeys(setupKeys, addedKeys),
    playback: useToolPlayer(),
    metronome: useMetronome(api, bpm),
    midi: useMidi(recorder),
    computerKeys: useComputerKeys(recorder, pianoKeys, {
      addRest: notes.rest,
      isReplacing: replace.index !== undefined,
      stopReplacing: replace.cancel,
    }),
  };
}
