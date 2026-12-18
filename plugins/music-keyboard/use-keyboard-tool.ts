import { useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../music/services';
import type { ToolsService } from '../tools/services';
import { usePlayback } from './keyboard-actions';
import type { Recording } from './keyboard-actions';
import {
  FIRST_OCTAVE,
  semitoneOfComputerKey,
  showPianoKeys,
  withAddedPianoKeys,
} from './key-layout';
import type { PianoKey } from './key-layout';
import { readInstrument, readKeys } from './read-setup';
import { keyId, pitchKey } from './tool-keys';
import type { ToolKey } from './tool-keys';
import { useKeyboardNotes } from './use-keyboard-notes';
import { useMetronome } from './use-metronome';
import { useMidi } from './use-midi';
import type { KeyHands } from './use-midi';

/** What the tool block's mouth sets up: the keys, and the instrument they play, if it names one. */
type Setup = { keys: ToolKey[]; instrument: string | undefined };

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

// The hertz and drum keys: the tool block's own, then those added in the tool, each key once.
function listExtraKeys(setupKeys: readonly ToolKey[], added: readonly ToolKey[]): ToolKey[] {
  const extra = [...setupKeys, ...added].filter((key) => key.kind !== 'pitch');
  return extra.filter(
    (key, index) => extra.findIndex((other) => keyId(other) === keyId(key)) === index,
  );
}

/** Everything the Music Keyboard tool keeps: its keys, tempo, octave, notes, playback, metronome and MIDI. */
export function useKeyboardTool(api: PluginApi, toolWindow: ToolProps['toolWindow']) {
  const setup = useSetup(api, toolWindow);
  const [octave, setOctave] = useState(FIRST_OCTAVE);
  // The keyboard starts at the project's tempo; recorded lengths are read at the tempo in the box.
  const [bpm, setBpm] = useState(() =>
    api.services.get<MusicTempoService>('music.tempo').projectTempo(),
  );
  const [isAddingKey, setIsAddingKey] = useState(false);
  const notes = useKeyboardNotes(api, toolWindow, bpm, setup.instrument);
  const pianoKeys = withAddedPianoKeys(showPianoKeys(setup.keys, octave), notes.addedKeys);
  const recording: Recording = { notes: notes.notes, bpm, instrument: setup.instrument };
  return {
    octave,
    setOctave,
    bpm,
    setBpm,
    isAddingKey,
    toggleAddKey: () => {
      setIsAddingKey(!isAddingKey);
    },
    notes,
    recorder: notes.recorder,
    pianoKeys,
    extraKeys: listExtraKeys(setup.keys, notes.addedKeys),
    recording,
    playback: usePlayback(api, recording),
    metronome: useMetronome(api, bpm),
    midi: useMidi(notes.recorder),
    computerKeys: useComputerKeys(notes.recorder, pianoKeys),
  };
}
