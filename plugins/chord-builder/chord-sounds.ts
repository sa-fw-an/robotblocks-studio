import type { PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';
import { chordSemitones } from './chords';
import type { ChordName } from './chords';

const TONIC_OCTAVE = 4;
// C4, the tonic when music can't read the key's name.
const C4_SEMITONES = 48;
const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'chord-builder';
const PREVIEW_VOLUME = 50;
const SECONDS_PER_MINUTE = 60;

/** Semitones above C0 of the key's tonic in octave 4, like 55 for G: each chord is built up from it. */
export function tonicSemitones(api: PluginApi, tonic: string): number {
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  return pitches.semitonesOf({ name: tonic, octave: TONIC_OCTAVE }) ?? C4_SEMITONES;
}

/** How long one beat, a quarter note, lasts at the project's tempo, in seconds. */
export function beatSeconds(api: PluginApi): number {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  return SECONDS_PER_MINUTE / tempo;
}

/** Plays every note of the chord now, together, for one beat. */
export function playChord(api: PluginApi, tonic: string, chord: ChordName): void {
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const sound = api.services.get<SoundService>('sound');
  const root = tonicSemitones(api, tonic);
  for (const semitones of chordSemitones(chord)) {
    sound.playNow({
      channel: PREVIEW_CHANNEL,
      instrument: PREVIEW_INSTRUMENT,
      hz: pitches.hertzOfSemitones(root + semitones),
      length: beatSeconds(api),
      volume: PREVIEW_VOLUME,
    });
  }
}
