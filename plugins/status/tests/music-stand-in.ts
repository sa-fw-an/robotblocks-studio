import type { PluginApi } from '@rbs/plugin-api';

const LETTER_STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const C_MAJOR_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'].map((name) => ({ name, octave: 4 }));

// The pitch-names setting, which the stand-in for music's words follows.
export type PitchNames = 'letters' | 'solfege';

const SOLFEGE: Record<string, string> = {
  C: 'do',
  D: 're',
  E: 'mi',
  F: 'fa',
  G: 'sol',
  A: 'la',
  B: 'ti',
};

function pitchWordsIn(pitchNames: PitchNames, pitch: { name: string; octave: number }): string {
  const letter = pitch.name.charAt(0);
  const base = pitchNames === 'solfege' ? (SOLFEGE[letter] ?? letter) : letter;
  const signs = pitch.name.slice(1).replaceAll('b', '♭').replaceAll('#', '♯');
  return `${base}${signs} ${String(pitch.octave)}`;
}

// A stand-in for music's services: the project in C major, and pitch names in letters or solfège.
export const musicStandIn = (pitchNames: PitchNames) => ({
  start(api: PluginApi) {
    api.services.provide('music.pitches', {
      semitonesOf: ({ name, octave }: { name: string; octave: number }) =>
        (LETTER_STEPS[name.charAt(0)] ?? 0) + (name.endsWith('b') ? -1 : 0) + 12 * octave,
    });
    api.services.provide('music.key', {
      scaleNotes: () => C_MAJOR_NOTES,
      spellInProjectKey: (semitones: number) => {
        const name = Object.keys(LETTER_STEPS).find(
          (letter) => LETTER_STEPS[letter] === semitones % 12,
        );
        return { name: name ?? 'C', octave: Math.floor(semitones / 12) };
      },
    });
    api.services.provide('music.modes', {
      listModes: () => [{ name: 'minor', semitones: [0, 2, 3, 5, 7, 8, 10] }],
    });
    api.services.provide('music.settings', {
      startingMusic: () => ({
        tempo: 90,
        meter: { beatsPerBar: 4, beatValue: { top: 1, bottom: 4 } },
        key: { tonic: 'C', mode: 'major' },
        instrument: 'sound.flute',
      }),
    });
    api.services.provide('music.words', {
      pitchWords: (pitch: { name: string; octave: number }) => pitchWordsIn(pitchNames, pitch),
    });
  },
});
