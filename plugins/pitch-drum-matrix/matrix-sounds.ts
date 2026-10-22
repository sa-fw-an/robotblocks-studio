import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import type { MatrixPitch } from './matrix-model';

// Semitones above C for each plain pitch name, in letters and in solfège.
const NAME_SEMITONES: Record<string, number> = {
  c: 0,
  do: 0,
  d: 2,
  re: 2,
  e: 4,
  mi: 4,
  f: 5,
  fa: 5,
  g: 7,
  sol: 7,
  a: 9,
  la: 9,
  b: 11,
  ti: 11,
};
const ACCIDENTALS: Record<string, number> = { '': 0, '#': 1, '♯': 1, b: -1, '♭': -1 };
const PITCH_NAME = /^([a-z]+?)([#♯b♭]?)$/;
// Equal temperament with A4 at 440 Hz: a preview only. A4 is 57 semitones above C0.
const A4_HZ = 440;
const A4_FROM_C0 = 57;
const PREVIEW_SECONDS = 0.25;
const PREVIEW_VOLUME = 50;
const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'pitch-drum-matrix';

/** A pitch's hertz in equal temperament, or undefined for a name it can't read, like an East Indian name. */
export function pitchHertz(pitch: MatrixPitch): number | undefined {
  const match = PITCH_NAME.exec(pitch.name.trim().toLowerCase());
  const natural = NAME_SEMITONES[match?.[1] ?? ''];
  const accidental = ACCIDENTALS[match?.[2] ?? ''];
  if (natural === undefined || accidental === undefined) return undefined;
  const fromC0 = 12 * pitch.octave + natural + accidental;
  return A4_HZ * 2 ** ((fromC0 - A4_FROM_C0) / 12);
}

/** The words for a pitch, like `sol♯ 4`. */
export function pitchWords(pitch: MatrixPitch): string {
  return `${pitch.name.replace('#', '♯')} ${String(pitch.octave)}`;
}

export function playPitch(api: PluginApi, pitch: MatrixPitch): void {
  const hz = pitchHertz(pitch);
  if (hz === undefined) return;
  const sound = api.services.get<SoundService>('sound');
  sound.playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz,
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
