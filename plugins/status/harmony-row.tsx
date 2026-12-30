import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ThreadStatus } from '@rbs/plugin-api';
import { chordLetters } from './chord-letters';
import { chordSymbol, findChord, isConsonant } from './chords';
import type { FoundChord } from './chords';
import { findHarmonyServices, keyNow, listChords } from './harmony-now';
import type { ChordsNow, HarmonyServices } from './harmony-now';
import { IntervalTable } from './interval-table';
import { listIntervals } from './intervals';
import { leadingNoteOf, romanNumeral } from './roman-numerals';
import type { HarmonyKey } from './roman-numerals';
import { findVoiceLeadingWarnings } from './voice-leading';

const NO_VALUE = '–';
const PART_GAP = ' · ';
// A chord's name has no octave, so its notes are named in any one octave and the octave is cut off.
const NAMING_OCTAVE = 4;

// The words end in the octave, like `B♭ 4`.
function withoutOctave(words: string): string {
  const space = words.lastIndexOf(' ');
  return space === -1 ? words : words.slice(0, space);
}

// What the row shows: the pitches of the chord now, the chord they make, and the key it is heard in.
type Harmony = {
  chords: ChordsNow;
  semitones: number[];
  key: HarmonyKey;
  chord: FoundChord | undefined;
};

function readHarmony(threads: readonly ThreadStatus[], services: HarmonyServices): Harmony {
  const chords = listChords(threads);
  const semitones = chords.now.map((voice) => voice.semitones);
  const key = keyNow(threads, services);
  return { chords, semitones, key, chord: findChord(semitones, leadingNoteOf(key)) };
}

function harmonyParts(api: PluginApi, services: HarmonyServices, harmony: Harmony): string[] {
  const { chords, semitones, key, chord } = harmony;
  if (semitones.length < 2) return [];
  const parts: string[] = [];
  if (chord !== undefined) {
    const letters = chordLetters(chord, key);
    const wordsOf = (name: string) =>
      withoutOctave(services.words.pitchWords({ name, octave: NAMING_OCTAVE }));
    parts.push(chordSymbol(chord, wordsOf(letters.root), wordsOf(letters.bass)));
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

/** The Harmony row: the chord all threads sound now, its Roman numeral, whether it is consonant, voice-leading warnings, and the interval from the lowest note to each other. Nothing without music. */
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
  const harmony = readHarmony(threads, services);
  const parts = harmonyParts(api, services, harmony);
  const intervals = listIntervals(harmony.semitones, harmony.chord, harmony.key, (semitones) =>
    services.key.spellInProjectKey(semitones),
  );
  return (
    <tfoot>
      <tr>
        <th scope="row">{api.text.find('harmony.label')}</th>
        <td colSpan={columnCount}>
          <p className="status-harmony">
            {parts.length === 0 && NO_VALUE}
            {/* Names like "vii°" keep their order right to left. */}
            {parts.map((part, index) => (
              <Fragment key={part}>
                {index > 0 && PART_GAP}
                <bdi>{part}</bdi>
              </Fragment>
            ))}
          </p>
          {intervals.length > 0 && (
            <IntervalTable
              api={api}
              intervals={intervals}
              pitchWords={(pitch) => services.words.pitchWords(pitch)}
            />
          )}
        </td>
      </tr>
    </tfoot>
  );
}
