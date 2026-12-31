import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';
import type { Matrix, MatrixPitch } from './matrix-model';

// Each row gets a second, and the drum plays a quarter of a second after the pitch.
const ROW_SECONDS = 1;
const DRUM_AFTER_SECONDS = 0.25;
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

// A row sounds its pitch, then its drum a moment later; a name music can't read stays quiet.
function pitchThenDrum(api: PluginApi, pitch: MatrixPitch, drum: string): PreviewStep[] {
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const semitones = pitches.semitonesOf(pitch);
  const played = { channel: PREVIEW_CHANNEL, length: PREVIEW_SECONDS, volume: PREVIEW_VOLUME };
  const notes =
    semitones === undefined
      ? []
      : [{ ...played, instrument: PREVIEW_INSTRUMENT, hz: pitches.hertzOfSemitones(semitones) }];
  // The drums plugin adds each kit sound to the sound service as `drums.<id>`.
  const hits = [{ ...played, instrument: `drums.${drum}` }];
  return [
    { seconds: DRUM_AFTER_SECONDS, notes, hits: [] },
    { seconds: ROW_SECONDS - DRUM_AFTER_SECONDS, notes: [], hits },
  ];
}

// A row as preview steps, a second in all: its pitch, then its drum. A row with no drum is one quiet step.
function rowSteps(api: PluginApi, matrix: Matrix, row: number): PreviewStep[] {
  const pitch = matrix.pitches[row];
  const drum = matrix.drumOfRow[row];
  if (pitch === undefined || drum === undefined) {
    return [{ seconds: ROW_SECONDS, notes: [], hits: [] }];
  }
  return pitchThenDrum(api, pitch, drum);
}

/** Plays a row's pitch, then its drum a moment later, as clicking a cell does. A row with no drum stays quiet. */
export function playRow(api: PluginApi, matrix: Matrix, row: number): void {
  const sound = api.services.get<SoundService>('sound');
  sound.playPreview(rowSteps(api, matrix, row), () => undefined);
}

/** Goes down the rows, a second each, as a preview on the sound clock, telling `showRow` which row plays. Gives back its stop. */
export function playRows(
  api: PluginApi,
  matrix: Matrix,
  showRow: (row: number | undefined) => void,
): () => void {
  const stepsByRow = matrix.pitches.map((_pitch, row) => rowSteps(api, matrix, row));
  // A row with both a pitch and a drum is two steps; a quiet row is one.
  const rowOfStep = stepsByRow.flatMap((stepsOfRow, row) => stepsOfRow.map(() => row));
  const sound = api.services.get<SoundService>('sound');
  return sound.playPreview(stepsByRow.flat(), (step) => {
    showRow(step === undefined ? undefined : rowOfStep[step]);
  });
}
