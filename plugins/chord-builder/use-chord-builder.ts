import { useState } from 'react';
import type { PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { chordInMode, chordNames } from './chords';
import { fillWith } from './famous-progressions';
import type { FamousProgression } from './famous-progressions';
import type { ChordName } from './chords';
import { playChord } from './chord-sounds';
import { writeSetupKey } from './key-step';
import type { Key } from './keys';
import {
  changeBeatsPerBar,
  changeKey,
  emptyBeats,
  FIRST_BEATS_PER_BAR,
  fitBeats,
  placeChord,
  progressionToSave,
  readSavedProgression,
} from './progression';
import type { Progression } from './progression';
import { readBarCount, readSetupKey } from './read-setup';

const FIRST_KEY: Key = { tonic: 'C', mode: 'major' };

// The bars come from the tool block; the beats in a bar from what was kept for this tool block, else 4. The key comes from a
// `set-key` inside it (picking a key writes it there), else from what was kept, else C major. The chords come from what was kept.
function startProgression(api: PluginApi, toolWindow: ToolWindow): Progression {
  const project = api.program.read();
  const barCount = readBarCount(project, toolWindow.openedFrom);
  const setup = api.services.get<ToolsService>('tools').listSetup(project, toolWindow.openedFrom);
  const saved = readSavedProgression(toolWindow.savedWork);
  const kept = saved ?? {
    key: FIRST_KEY,
    beatsPerBar: FIRST_BEATS_PER_BAR,
    beats: emptyBeats(barCount, FIRST_BEATS_PER_BAR),
  };
  const started = changeKey(kept, readSetupKey(setup) ?? kept.key);
  return { ...started, beats: fitBeats(started.beats, barCount, started.beatsPerBar) };
}

/** The progression the tool shows, the chord picked to place next, and the changes a person makes. */
export function useChordBuilder(api: PluginApi, toolWindow: ToolWindow) {
  const [progression, setProgression] = useState(() => startProgression(api, toolWindow));
  const [picked, setPicked] = useState<ChordName>(() => chordNames(progression.key.mode)[0] ?? '');
  // Each change is kept for this tool block, so closing and opening the tool from it brings it back.
  const change = (next: Progression) => {
    setProgression(next);
    toolWindow.saveWork(progressionToSave(next));
    toolWindow.setUnsavedWork(next.beats.some((chord) => chord !== undefined));
  };
  return {
    progression,
    picked,
    pick: (chord: ChordName) => {
      setPicked(chord);
      playChord(api, progression.key, chord);
    },
    // A beat that gets a chord plays it.
    placeOnBeat: (beat: number) => {
      const beats = placeChord(progression.beats, beat, picked);
      change({ ...progression, beats });
      if (beats[beat] !== undefined) playChord(api, progression.key, picked);
    },
    changeKey: (key: Key) => {
      change(changeKey(progression, key));
      writeSetupKey(api, toolWindow.openedFrom, key);
      setPicked(chordInMode(picked, key.mode));
    },
    changeBeatsPerBar: (beatsPerBar: number) => {
      change(changeBeatsPerBar(progression, beatsPerBar));
    },
    fill: (famous: FamousProgression) => {
      change(fillWith(progression, famous));
    },
    clear: () => {
      change({ ...progression, beats: progression.beats.map(() => undefined) });
    },
  };
}
