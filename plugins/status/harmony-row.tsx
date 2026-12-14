import type { ReactNode } from 'react';
import type { PluginApi, ThreadStatus } from '@rbs/plugin-api';
import { chordSymbol, findChord, isConsonant } from './chords';
import { findHarmonyServices, keyNow, listChords } from './harmony-now';
import type { ChordsNow, HarmonyServices } from './harmony-now';
import { leadingNoteOf, romanNumeral } from './roman-numerals';
import { findVoiceLeadingWarnings } from './voice-leading';

const NO_VALUE = '–';
const PART_GAP = ' · ';

// The words end in the octave, like `B♭ 4`; a chord's name has none.
function withoutOctave(words: string): string {
  const space = words.lastIndexOf(' ');
  return space === -1 ? words : words.slice(0, space);
}

function harmonyParts(
  api: PluginApi,
  services: HarmonyServices,
  threads: readonly ThreadStatus[],
  chords: ChordsNow,
): string[] {
  const semitones = chords.now.map((voice) => voice.semitones);
  if (semitones.length < 2) return [];
  const parts: string[] = [];
  const key = keyNow(threads, services);
  const chord = findChord(semitones, leadingNoteOf(key));
  if (chord !== undefined) {
    const nameOf = (pitch: number) => withoutOctave(services.key.pitchWordsInProjectKey(pitch));
    parts.push(chordSymbol(chord, nameOf(chord.root), nameOf(chord.bass)));
    parts.push(romanNumeral(chord, key));
  }
  parts.push(
    api.text.find(isConsonant(semitones, chord) ? 'harmony.consonant' : 'harmony.dissonant'),
  );
  for (const warning of findVoiceLeadingWarnings(chords.before, chords.now)) {
    parts.push(api.text.find(`harmony.${warning}`));
  }
  return parts;
}

/** The Harmony row: the chord all threads sound now, its Roman numeral, whether it is consonant, and voice-leading warnings. Nothing without music. */
export function HarmonyRow({
  api,
  threads,
  columnCount,
}: {
  api: PluginApi;
  threads: readonly ThreadStatus[];
  columnCount: number;
}): ReactNode {
  const services = findHarmonyServices(api);
  if (services === undefined) return null;
  const parts = harmonyParts(api, services, threads, listChords(threads));
  return (
    <tfoot>
      <tr>
        <th scope="row">{api.text.find('harmony.label')}</th>
        <td colSpan={columnCount}>{parts.length === 0 ? NO_VALUE : parts.join(PART_GAP)}</td>
      </tr>
    </tfoot>
  );
}
