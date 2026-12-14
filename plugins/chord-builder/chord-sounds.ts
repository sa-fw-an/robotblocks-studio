import type { PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';
import { chordNotes } from './chords';
import type { ChordName } from './chords';
import { tonicSemitones } from './keys';
import type { Key } from './keys';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'chord-builder';
const PREVIEW_VOLUME = 50;
const SECONDS_PER_MINUTE = 60;

/** How long one beat, a quarter note, lasts at the project's tempo, in seconds. */
export function beatSeconds(api: PluginApi): number {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  return SECONDS_PER_MINUTE / tempo;
}

/** Plays every note of the chord now, together, for one beat. */
export function playChord(api: PluginApi, key: Key, chord: ChordName): void {
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const sound = api.services.get<SoundService>('sound');
  for (const note of chordNotes(key.mode, chord)) {
    sound.playNow({
      channel: PREVIEW_CHANNEL,
      instrument: PREVIEW_INSTRUMENT,
      hz: pitches.hertzOfSemitones(tonicSemitones(key.tonic) + note.semitones),
      length: beatSeconds(api),
      volume: PREVIEW_VOLUME,
    });
  }
}
