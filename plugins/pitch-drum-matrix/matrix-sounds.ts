import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { SoundService } from '../sound/services';
import type { MatrixPitch } from './matrix-model';

const PREVIEW_SECONDS = 0.25;
const PREVIEW_VOLUME = 50;
const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'pitch-drum-matrix';

/** The words for a row's pitch, as its blocks are written: spelled for the project's key, in the person's pitch names, like `ti♭ 4` in F major. A name music can't read shows as typed. */
export function pitchWords(api: PluginApi, pitch: MatrixPitch): string {
  const semitones = api.services.get<MusicPitchesService>('music.pitches').semitonesOf(pitch);
  if (semitones === undefined) return `${pitch.name} ${String(pitch.octave)}`;
  return api.services.get<MusicKeyService>('music.key').pitchWordsInProjectKey(semitones);
}

/** Plays a pitch now, as music's tools preview it; a name music can't read stays quiet. */
export function playPitch(api: PluginApi, pitch: MatrixPitch): void {
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const semitones = pitches.semitonesOf(pitch);
  if (semitones === undefined) return;
  const sound = api.services.get<SoundService>('sound');
  sound.playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: pitches.hertzOfSemitones(semitones),
    length: PREVIEW_SECONDS,
    volume: PREVIEW_VOLUME,
  });
}

// The drums plugin adds each kit sound to the sound service as `drums.<id>` (11 §5.6).
export function playDrum(api: PluginApi, drum: string): void {
  const sound = api.services.get<SoundService>('sound');
  sound.hitNow({
    channel: PREVIEW_CHANNEL,
    instrument: `drums.${drum}`,
    length: PREVIEW_SECONDS,
    volume: PREVIEW_VOLUME,
  });
}
