import type { MusicKeyService, MusicPitchesService } from '../music/services';

/** A pitch as the `music.pitch` slot saves it, like `{ name: 'sol', octave: 4 }` (11 §9). */
export type Pitch = { name: string; octave: number };

/** Music's pitch reader and key speller, which read and spell the pitch rows. */
export type PitchServices = { pitches: MusicPitchesService; key: MusicKeyService };

/** The words a pitch row shows, like `ti♭ 4`. */
export type PitchWords = (pitch: Pitch) => string;

/** Names pitch rows as their blocks are written: spelled for the project's key, in the person's pitch names, like `ti♭ 4` in F major. A name music can't read shows as typed. */
export function spelledPitchWords(pitches: MusicPitchesService, key: MusicKeyService): PitchWords {
  return (pitch) => {
    const semitones = pitches.semitonesOf(pitch);
    if (semitones === undefined) return `${pitch.name} ${String(pitch.octave)}`;
    return key.pitchWordsInProjectKey(semitones);
  };
}
