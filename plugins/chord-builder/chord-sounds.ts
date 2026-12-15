import type { PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';
import { chordNotes } from './chords';
import type { ChordName } from './chords';
import { tonicSemitones } from './keys';
import type { Key } from './keys';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'chord-builder';
const PREVIEW_VOLUME = 50;
const SECONDS_PER_MINUTE = 60;

/** How long one beat, a quarter note, lasts at the project's tempo, in seconds. */
function beatSeconds(api: PluginApi): number {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  return SECONDS_PER_MINUTE / tempo;
}

/** A beat of the progression as a preview step: every note of its chord together, or nothing for an empty beat. */
export function chordStep(api: PluginApi, key: Key, chord: ChordName | undefined): PreviewStep {
  const seconds = beatSeconds(api);
  if (chord === undefined) return { seconds, notes: [], hits: [] };
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const notes = chordNotes(key.mode, chord).map((note) => ({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: pitches.hertzOfSemitones(tonicSemitones(key.tonic) + note.semitones),
    length: seconds,
    volume: PREVIEW_VOLUME,
  }));
  return { seconds, notes, hits: [] };
}

/** Plays every note of the chord now, together, for one beat. */
export function playChord(api: PluginApi, key: Key, chord: ChordName): void {
  const sound = api.services.get<SoundService>('sound');
  for (const note of chordStep(api, key, chord).notes) sound.playNow(note);
}
