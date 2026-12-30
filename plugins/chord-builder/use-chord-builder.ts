import { useState } from 'react';
import { showMade, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { EditStep, PlainValue, PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { chordInMode, chordNames } from './chords';
import { fillWith } from './famous-progressions';
import type { FamousProgression } from './famous-progressions';
import type { ChordName } from './chords';
import { playChord } from './chord-sounds';
import { setupKeyStep } from './key-step';
import type { Key } from './keys';
import {
  changeKey,
  countBars,
  FIRST_BEATS_PER_BAR,
  fitBars,
  madeBlocksOf,
  placeChord,
  progressionToSave,
  readSavedProgression,
} from './progression';
import type { Progression } from './progression';
import { readBarCount, readSetupKey } from './read-setup';
import { writeChordsStep } from './write-blocks';

/** What the last Make blocks did: added new blocks, or changed the ones there. */
export type Made = 'made' | 'updated';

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
    beats: [],
    cutOff: [],
  };
  const started = changeKey(kept, readSetupKey(setup) ?? kept.key);
  return fitBars(started, barCount, started.beatsPerBar);
}

// The blocks made from the progression, and what writes them again.
function useMakeBlocks(api: PluginApi, toolWindow: ToolWindow, progression: Progression) {
  // Those blocks may be deleted while the tool is open.
  useRedrawOnProjectChange(api);
  const [ids, setIds] = useState<PlainValue>(() => madeBlocksOf(toolWindow.savedWork));
  const [last, setLast] = useState<{ made: Made; from: Progression }>();
  const old = api.services.get<ToolsService>('tools').stillMade(api.program.read(), ids);
  return {
    ids,
    isUpdate: old.length > 0,
    // The made words stay until the progression changes, since every change makes a new progression.
    made: last?.from === progression ? last.made : undefined,
    makeBlocks: () => {
      const written = writeChordsStep(api, progression, old, toolWindow.openedFrom);
      toolWindow.saveWork(progressionToSave(progression, written.made), written.step);
      setIds(written.made);
      setLast({ made: old.length > 0 ? 'updated' : 'made', from: progression });
      showMade(api, written.made);
    },
  };
}

/** The progression the tool shows, the chord picked to place next, and the changes a person makes. */
export function useChordBuilder(api: PluginApi, toolWindow: ToolWindow) {
  const [progression, setProgression] = useState(() => startProgression(api, toolWindow));
  const [picked, setPicked] = useState<ChordName>(() => chordNames(progression.key.mode)[0] ?? '');
  const { ids, ...making } = useMakeBlocks(api, toolWindow, progression);
  // Each change is kept for this tool block, so closing and opening the tool from it brings it back.
  // With a step that also changes a block, one undo takes back both.
  const change = (next: Progression, step?: EditStep) => {
    setProgression(next);
    toolWindow.saveWork(progressionToSave(next, ids), step);
  };
  return {
    ...making,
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
      change(changeKey(progression, key), setupKeyStep(api, toolWindow.openedFrom, key));
      setPicked(chordInMode(picked, key.mode));
    },
    changeBeatsPerBar: (beatsPerBar: number) => {
      change(fitBars(progression, countBars(progression), beatsPerBar));
    },
    fill: (famous: FamousProgression) => {
      change(fillWith(progression, famous));
    },
    clear: () => {
      change({ ...progression, beats: progression.beats.map(() => undefined), cutOff: [] });
    },
  };
}
