import type { Hairpin } from '../import-song/services';
import type { AbcVoice, ReaderTools } from './abc-voice';

// ABC's names for an accent on the next note or chord.
const ACCENTS = new Set(['accent', '>', 'emphasis']);
// A hairpin starts at `!<(!` and stops at `!<)!` after its last note; `<` and `>` are the short names.
const HAIRPIN_STARTS = new Map<string, Hairpin>([
  ['crescendo(', 'crescendo'],
  ['<(', 'crescendo'],
  ['diminuendo(', 'decrescendo'],
  ['>(', 'decrescendo'],
]);
const HAIRPIN_STOPS = new Set(['crescendo)', '<)', 'diminuendo)', '>)']);

/** `.`: the next note or chord is staccato. */
export function playStaccato(voice: AbcVoice): void {
  voice.isStaccato = true;
}

/** A decoration like `!p!`, `!accent!` or `!<(!`: a dynamics mark gives its volume to the voice's
 * notes after it, an accent marks the next note, and a hairpin holds from its start to its stop. */
export function playDecoration(voice: AbcVoice, name: string, tools: ReaderTools): void {
  voice.volume = tools.volumeOf(name) ?? voice.volume;
  if (ACCENTS.has(name)) voice.isAccented = true;
  if (HAIRPIN_STARTS.has(name)) voice.hairpin = HAIRPIN_STARTS.get(name);
  if (HAIRPIN_STOPS.has(name)) voice.hairpin = undefined;
}
