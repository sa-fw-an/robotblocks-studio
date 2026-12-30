import { compareFractions, makeFraction } from '@rbs/plugin-api';
import type { BlockCtx, Fraction } from '@rbs/plugin-api';
import type { SettingsReader, TuningSettings } from './player';
import { QUARTERS_PER_WHOLE_NOTE } from './beat-time';
import memory from './memory';
import type { DefinedMode, Meter, MusicThreadMemory, TemperamentChoice } from './memory';
import type { Temperament, Tuning } from './pitch-hertz';
import { modeOffsets } from './modes';
import { edoStepsOf } from './edo-steps';
import { readPitchName } from './pitch-names';
import { SEMITONES_PER_OCTAVE, tonicStep, withinSteps } from './scales';
import type { Key, Scale } from './scales';
import {
  A4_SETTING,
  HIGHEST_TEMPO,
  INSTRUMENT_SETTING,
  KEY_SETTING,
  LOWEST_TEMPO,
  METER_SETTING,
  MODE_SETTING,
  MOVABLE_DO_SETTING,
  readCustomTemperament,
  TEMPERAMENT_SETTING,
  TEMPO_SETTING,
} from './settings';
import { choiceByName } from './named-temperaments';
import { CUSTOM_TEMPERAMENT, EQUAL_TEMPERAMENT, octaveRatioOf, ratiosOf } from './temperaments';

// The slowest tempo a MIDI file can hold: 30 beats a minute of a 1/32 note.
const FEWEST_QUARTERS = 3.75;

/** Quarter notes per minute from beats per minute, from 30 up, and the note value of one beat. Kept to 3.75–1000. */
export function quarterNotesPerMinute(beatsPerMinute: number, beatValue: Fraction): number {
  const beats = Math.max(beatsPerMinute, LOWEST_TEMPO);
  const quarters = (beats * beatValue.top * QUARTERS_PER_WHOLE_NOTE) / beatValue.bottom;
  return Math.min(Math.max(quarters, FEWEST_QUARTERS), HIGHEST_TEMPO);
}

/** The thread's own tempo, or else the master tempo at that run time, or else the setting. */
export function tempoAt(
  ctx: BlockCtx,
  settings: SettingsReader,
  thread: MusicThreadMemory,
  runTime: number,
): number {
  if (thread.tempo !== null) return thread.tempo;
  const changes = ctx.sharedMemory(memory).masterTempo.filter((change) => change.at <= runTime);
  return changes.at(-1)?.bpm ?? settings.read(TEMPO_SETTING);
}

/** The meter setting: its choices are all written `beats/value`, like `6/8`. */
export function meterOfSetting(settings: SettingsReader): Meter {
  const [beats = '4', value = '4'] = settings.read(METER_SETTING).split('/');
  return { beatsPerBar: Number(beats), beatValue: makeFraction(1, Number(value)) };
}

export function meterOf(settings: SettingsReader, thread: MusicThreadMemory): Meter {
  return thread.meter ?? meterOfSetting(settings);
}

export function isSameMeter(first: Meter, second: Meter): boolean {
  return (
    first.beatsPerBar === second.beatsPerBar &&
    compareFractions(first.beatValue, second.beatValue) === 0
  );
}

// A custom list that can't be read plays in equal temperament; `set-temperament` says so with an error.
/** The temperament a name and base pitch choose, with its ratios and the octave it repeats at. */
export function temperamentOf(settings: SettingsReader, choice: TemperamentChoice): Temperament {
  // A named custom temperament brings its own ratios, and plays as the custom one does.
  const custom = choice.custom ?? readCustomTemperament(settings);
  const name = choice.custom === undefined ? choice.name : CUSTOM_TEMPERAMENT;
  const ratios = ratiosOf(name, custom);
  if (ratios === undefined) return EQUAL_TEMPERAMENT;
  return { name, ratios, octaveRatio: octaveRatioOf(name, custom), base: choice.base };
}

// A mode made in a temperament like `equal-19` counts the tonic in that temperament's steps too.
function scaleOf(key: Key, modes: Record<string, DefinedMode>): Scale {
  const defined = modes[key.mode];
  if (defined === undefined) return { tonic: tonicStep(key), offsets: modeOffsets(key.mode) };
  const { offsets, stepsPerOctave } = defined;
  const tonicName = readPitchName(key.tonic) ?? { base: 'C', accidental: 0 };
  const tonic =
    stepsPerOctave === SEMITONES_PER_OCTAVE
      ? tonicStep(key)
      : withinSteps(edoStepsOf(tonicName, 0, stepsPerOctave), stepsPerOctave);
  return { tonic, offsets, stepsPerOctave };
}

/** The tuning from the settings alone, before any block changes the key, movable do or temperament. */
export function defaultTuning(settings: TuningSettings): Tuning {
  const key = { tonic: settings.read(KEY_SETTING), mode: settings.read(MODE_SETTING) };
  const name = settings.read(TEMPERAMENT_SETTING);
  const temperament = choiceByName(settings.readProject(), name, EQUAL_TEMPERAMENT.base);
  return {
    key,
    scale: scaleOf(key, {}),
    isMovableDo: settings.read(MOVABLE_DO_SETTING),
    a4: settings.read(A4_SETTING),
    temperament: temperamentOf(settings, temperament),
  };
}

export function tuningOf(settings: TuningSettings, thread: MusicThreadMemory): Tuning {
  const tuning = defaultTuning(settings);
  const key = thread.key ?? tuning.key;
  return {
    key,
    scale: scaleOf(key, thread.modes),
    isMovableDo: thread.movableDo ?? tuning.isMovableDo,
    a4: tuning.a4,
    temperament:
      thread.temperament === null
        ? tuning.temperament
        : temperamentOf(settings, thread.temperament),
  };
}

export function instrumentOf(settings: SettingsReader, thread: MusicThreadMemory): string {
  return thread.instrument ?? thread.defaultInstrument ?? settings.read(INSTRUMENT_SETTING);
}
