import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ThreadStatus } from '@rbs/plugin-api';
import { chordSymbol, findChord, isConsonant } from './chords';
import { findHarmonyServices, keyNow, listVoices } from './harmony-now';
import type { HarmonyServices } from './harmony-now';
import { romanNumeral } from './roman-numerals';
import { findVoiceLeadingWarnings } from './voice-leading';
import type { Voice } from './voice-leading';

// The chord sounding now and the one before it, so the row can tell how the voices moved.
type Moments = { now: Voice[]; before: Voice[] };

const NO_VALUE = '–';
const PART_GAP = ' · ';

function sameVoices(one: readonly Voice[], other: readonly Voice[]): boolean {
  if (one.length !== other.length) return false;
  return one.every((voice, index) => {
    const match = other[index];
    return (
      match !== undefined && voice.voice === match.voice && voice.semitones === match.semitones
    );
  });
}

// React's way to remember a value from an earlier screen refresh: set it while drawing when it changes.
function useMoments(voices: Voice[]): Moments {
  const [moments, setMoments] = useState<Moments>({ now: voices, before: [] });
  if (sameVoices(voices, moments.now)) return moments;
  const next = { now: voices, before: moments.now };
  setMoments(next);
  return next;
}

// The words end in the octave, like `B♭ 4`; a chord's name has none.
function withoutOctave(words: string): string {
  const space = words.lastIndexOf(' ');
  return space === -1 ? words : words.slice(0, space);
}

function harmonyParts(
  api: PluginApi,
  services: HarmonyServices,
  threads: readonly ThreadStatus[],
  moments: Moments,
): string[] {
  const semitones = moments.now.map((voice) => voice.semitones);
  if (semitones.length < 2) return [];
  const parts: string[] = [];
  const chord = findChord(semitones);
  if (chord !== undefined) {
    const nameOf = (pitch: number) => withoutOctave(services.key.pitchWordsInProjectKey(pitch));
    parts.push(chordSymbol(chord, nameOf(chord.root), nameOf(chord.bass)));
    parts.push(romanNumeral(chord, keyNow(threads, services)));
  }
  parts.push(
    api.text.find(isConsonant(semitones, chord) ? 'harmony.consonant' : 'harmony.dissonant'),
  );
  for (const warning of findVoiceLeadingWarnings(moments.before, moments.now)) {
    parts.push(api.text.find(`harmony.${warning}`));
  }
  return parts;
}

function HarmonyCells({
  api,
  services,
  threads,
  columnCount,
}: {
  api: PluginApi;
  services: HarmonyServices;
  threads: readonly ThreadStatus[];
  columnCount: number;
}) {
  const moments = useMoments(listVoices(threads, services.pitches));
  const parts = harmonyParts(api, services, threads, moments);
  return (
    <tfoot>
      <tr>
        <th scope="row">{api.text.find('harmony.label')}</th>
        <td colSpan={columnCount}>{parts.length === 0 ? NO_VALUE : parts.join(PART_GAP)}</td>
      </tr>
    </tfoot>
  );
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
  return <HarmonyCells api={api} services={services} threads={threads} columnCount={columnCount} />;
}
