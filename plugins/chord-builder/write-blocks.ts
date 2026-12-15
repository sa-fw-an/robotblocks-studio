import type { BlockId, NewBlock, PluginApi } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { chordNotes } from './chords';
import type { ChordName } from './chords';
import { spellNote } from './keys';
import type { Key } from './keys';
import type { Progression } from './progression';

// Every beat is a quarter note.
const BEAT_VALUE = '1/4';

function beatBlocks(key: Key, chord: ChordName | undefined): NewBlock[] {
  if (chord === undefined) return [{ name: 'music.rest' }];
  return chordNotes(key.mode, chord).map((note) => ({
    name: 'music.pitch',
    slots: { pitch: spellNote(key, note) },
  }));
}

// Pitches are written in letters: movable do never moves a letter, so they play as the tool previewed.
/** `set-key` for the progression's key, `set-meter` for its beats a bar, then a quarter note for each beat: the chord's pitches played together, or a rest. */
export function progressionBlocks({ key, beatsPerBar, beats }: Progression): NewBlock[] {
  const setKey = { name: 'music.set-key', slots: { key: key.tonic, mode: key.mode } };
  const setMeter = { name: 'music.set-meter', slots: { beats: beatsPerBar, value: BEAT_VALUE } };
  const notes = beats.map((chord) => ({
    name: 'music.note',
    slots: { value: BEAT_VALUE },
    inside: { do: beatBlocks(key, chord) },
  }));
  return [setKey, setMeter, ...notes];
}

/** Writes the progression as a new stack in one edit step, so one undo takes it back. */
export function makeChordBlocks(
  api: PluginApi,
  progression: Progression,
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  api.program.apply(
    tools.addStackStep(
      api.program.read(),
      progressionBlocks(progression),
      'chord-builder.steps.makeChords',
      toolBlock,
    ),
  );
}
