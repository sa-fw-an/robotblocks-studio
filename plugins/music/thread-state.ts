import { makeFraction } from '@rbs/plugin-api';
import type { BlockCtx, Fraction, SettingsApi } from '@rbs/plugin-api';
import { QUARTERS_PER_WHOLE_NOTE } from './beat-time';
import memory from './memory';
import type { Meter, MusicThreadMemory } from './memory';
import type { Tuning } from './pitch-hertz';
import {
  A4_SETTING,
  INSTRUMENT_SETTING,
  KEY_SETTING,
  METER_SETTING,
  MODE_SETTING,
  MOVABLE_DO_SETTING,
  TEMPO_SETTING,
} from './settings';

const LOWEST_TEMPO = 1; // 07 §7
const HIGHEST_TEMPO = 1000;

/** Quarter notes per minute from beats per minute and the note value of one beat, kept to 1–1000 (07 §7). */
export function quarterNotesPerMinute(beatsPerMinute: number, beatValue: Fraction): number {
  const quarters = (beatsPerMinute * beatValue.top * QUARTERS_PER_WHOLE_NOTE) / beatValue.bottom;
  return Math.min(Math.max(quarters, LOWEST_TEMPO), HIGHEST_TEMPO);
}

/** The thread's own tempo, or else the master tempo at that run time, or else the setting (07 §7). */
export function tempoAt(
  ctx: BlockCtx,
  settings: SettingsApi,
  thread: MusicThreadMemory,
  runTime: number,
): number {
  if (thread.tempo !== null) return thread.tempo;
  const changes = ctx.sharedMemory(memory).masterTempo.filter((change) => change.at <= runTime);
  return changes.at(-1)?.bpm ?? settings.read(TEMPO_SETTING);
}

export function meterOf(settings: SettingsApi, thread: MusicThreadMemory): Meter {
  if (thread.meter !== null) return thread.meter;
  const [beats = '4', value = '4'] = settings.read(METER_SETTING).split('/');
  return { beatsPerBar: Number(beats), beatValue: makeFraction(1, Number(value)) };
}

/** The tuning from the settings alone, before any block changes the key or movable do. */
export function defaultTuning(settings: SettingsApi): Tuning {
  return {
    key: { tonic: settings.read(KEY_SETTING), mode: settings.read(MODE_SETTING) },
    isMovableDo: settings.read(MOVABLE_DO_SETTING),
    a4: settings.read(A4_SETTING),
  };
}

export function tuningOf(settings: SettingsApi, thread: MusicThreadMemory): Tuning {
  const tuning = defaultTuning(settings);
  return {
    key: thread.key ?? tuning.key,
    isMovableDo: thread.movableDo ?? tuning.isMovableDo,
    a4: tuning.a4,
  };
}

export function instrumentOf(settings: SettingsApi, thread: MusicThreadMemory): string {
  return thread.instrument ?? settings.read(INSTRUMENT_SETTING);
}
