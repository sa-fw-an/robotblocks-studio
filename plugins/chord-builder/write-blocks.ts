import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import type { NewBlock, ToolsService } from '../tools/services';
import { chordSemitones } from './chords';
import type { ChordName } from './chords';
import { tonicSemitones } from './chord-sounds';
import type { Progression } from './progression';

/** Spells a pitch this many semitones above C0 as a pitch slot saves it, like `{ name: 'fa#', octave: 4 }`. */
export type SpellPitch = (semitones: number) => { name: string; octave: number };

// Every beat is a quarter note.
const BEAT_VALUE = '1/4';

function beatBlocks(chord: ChordName | undefined, tonic: number, spell: SpellPitch): NewBlock[] {
  if (chord === undefined) return [{ name: 'music.rest' }];
  return chordSemitones(chord).map((semitones) => ({
    name: 'music.pitch',
    slots: { pitch: spell(tonic + semitones) },
  }));
}

/** `set-key` for the progression's major key, then a quarter note for each beat: the chord's pitches played together, or a rest. */
export function progressionBlocks(
  progression: Progression,
  tonic: number,
  spell: SpellPitch,
): NewBlock[] {
  const setKey = { name: 'music.set-key', slots: { key: progression.tonic, mode: 'major' } };
  const notes = progression.beats.map((chord) => ({
    name: 'music.note',
    slots: { value: BEAT_VALUE },
    inside: { do: beatBlocks(chord, tonic, spell) },
  }));
  return [setKey, ...notes];
}

/** Writes the progression as a new stack in one edit step, so one undo takes it back. */
export function makeChordBlocks(api: PluginApi, progression: Progression): void {
  const tools = api.services.get<ToolsService>('tools');
  // The stack sets its own key first, so its pitches are spelled for that key, like F♯ in D major.
  const key = { tonic: progression.tonic, mode: 'major' };
  const spell = (semitones: number) =>
    api.services.get<MusicKeyService>('music.key').spellPitch(semitones, key);
  const blocks = progressionBlocks(progression, tonicSemitones(api, progression.tonic), spell);
  api.program.apply(
    tools.addStackStep(api.program.read(), blocks, 'chord-builder.steps.makeChords'),
  );
}
