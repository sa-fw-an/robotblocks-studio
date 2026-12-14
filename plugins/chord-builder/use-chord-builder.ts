import { useState } from 'react';
import type { PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import type { ChordName } from './chords';
import { playChord } from './chord-sounds';
import {
  emptyBeats,
  fitBeats,
  placeChord,
  progressionToSave,
  readSavedProgression,
} from './progression';
import type { Progression } from './progression';
import { readBarCount, readSetupTonic } from './read-setup';

const FIRST_TONIC = 'C';

// The bars come from the tool block. The key comes from a `set-key` inside it, else from what
// this browser kept, else C. The chords come from what this browser kept.
function startProgression(api: PluginApi, toolWindow: ToolWindow): Progression {
  const project = api.program.read();
  const barCount = readBarCount(project, toolWindow.openedFrom);
  const setup = api.services.get<ToolsService>('tools').listSetup(project, toolWindow.openedFrom);
  const saved = readSavedProgression(toolWindow.saved);
  return {
    tonic: readSetupTonic(setup) ?? saved?.tonic ?? FIRST_TONIC,
    beats: saved === undefined ? emptyBeats(barCount) : fitBeats(saved.beats, barCount),
  };
}

/** The progression the tool shows, the chord picked to place next, and the changes a person makes. */
export function useChordBuilder(api: PluginApi, toolWindow: ToolWindow) {
  const [progression, setProgression] = useState(() => startProgression(api, toolWindow));
  const [picked, setPicked] = useState<ChordName>('I');
  // Each change is kept in this browser, so closing and opening the tool brings it back.
  const change = (next: Progression) => {
    setProgression(next);
    toolWindow.save(progressionToSave(next));
    toolWindow.setUnsavedWork(next.beats.some((chord) => chord !== undefined));
  };
  return {
    progression,
    picked,
    pick: (chord: ChordName) => {
      setPicked(chord);
      playChord(api, progression.tonic, chord);
    },
    // A beat that gets a chord plays it.
    placeOnBeat: (beat: number) => {
      const beats = placeChord(progression.beats, beat, picked);
      change({ ...progression, beats });
      if (beats[beat] !== undefined) playChord(api, progression.tonic, picked);
    },
    changeTonic: (tonic: string) => {
      change({ ...progression, tonic });
    },
    clear: () => {
      change({ ...progression, beats: progression.beats.map(() => undefined) });
    },
  };
}
