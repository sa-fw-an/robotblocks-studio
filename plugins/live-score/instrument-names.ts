import type { PluginApi } from '@rbs/plugin-api';
import type { SoundNamesService } from '../sound/services';
import type { LiveNote } from './live-score';

/** Where a thread's pitches change instrument: the run time of the first note on it, and the instrument's full name, like `sound.flute`. */
export type InstrumentChange = { at: number; instrument: string };

/** The instrument each stretch of a thread's pitches plays on, from its first pitched note on; a note that doesn't say keeps the one before. */
export function instrumentChanges(notes: readonly LiveNote[]): InstrumentChange[] {
  const changes: InstrumentChange[] = [];
  for (const note of notes) {
    if (note.pitches.length === 0 || note.instrument === '') continue;
    if (changes.at(-1)?.instrument === note.instrument) continue;
    changes.push({ at: note.start, instrument: note.instrument });
  }
  return changes;
}

// Scores name an instrument with a capital, like "Flute"; a script with no capitals stays as it is.
/** A name as a score writes it, with a capital first letter. */
export function capitalized(name: string): string {
  return name.charAt(0).toLocaleUpperCase() + name.slice(1);
}

/** An instrument's name as a score writes it, in the language shown, from the sound plugin; without it, its full name. */
export function instrumentName(api: PluginApi, instrument: string): string {
  const words = api.services.find<SoundNamesService>('sound.names')?.nameOf(instrument);
  return capitalized(words ?? instrument);
}
