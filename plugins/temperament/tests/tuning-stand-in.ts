import type { Change } from '@rbs/plugin-api';
import type { CustomTemperament, MusicTuningService } from '../../music/services';
import { PITCHES } from './pitches-stand-in';

/** A named temperament as the stand-in keeps it. */
export type NamedStandIn = { name: string } & CustomTemperament;

/** Music's temperaments as the stand-in keeps them: the custom one's ratios and octave, and the named ones. */
export type TuningRecord = { custom: string[]; octave: string; named: NamedStandIn[] };

/** The hertz music plays C4 at in just intonation. */
export const JUST_C4_HZ = 264;

const TEMPERAMENT_NAMES = [
  'equal',
  'just',
  'equal-5',
  'meantone-third',
  'meantone-quarter',
  'custom',
];
const JUST_RATIOS = [
  ...['1/1', '16/15', '9/8', '6/5', '5/4', '4/3'],
  ...['45/32', '3/2', '8/5', '5/3', '9/5', '15/8'],
];
const EQUAL_STEP_COUNTS: Record<string, number> = { equal: 12, 'equal-5': 5, 'meantone-third': 19 };

function isRising(ratios: readonly number[]): boolean {
  return ratios.every((ratio, index) => index === 0 || ratio > (ratios[index - 1] ?? 0));
}

function readRatio(word: string): number {
  const [top = NaN, bottom = 1] = word.split('/').map(Number);
  return top / bottom;
}

// Like music's: 1/1 first, each ratio bigger than the last, all below the octave. Ratios here are fractions or decimals.
function readRatios({ ratios, octave }: CustomTemperament): number[] | undefined {
  const read = ratios.map(readRatio);
  const isInOctave = (read.at(-1) ?? 2) < readRatio(octave);
  return read[0] === 1 && isRising(read) && isInOctave ? read : undefined;
}

function setSetting(setting: string, before: string, after: string): Change {
  return { kind: 'setSetting', plugin: 'music', setting, before, after };
}

// The stand-in keeps the whole list as the change's `after`, so applying it is one assignment.
function namedChange(after: NamedStandIn[]): Change[] {
  return [{ kind: 'setPluginData', plugin: 'music', before: null, after: { temperaments: after } }];
}

function customChanges(record: TuningRecord, name: string, custom: CustomTemperament) {
  if (readRatios(custom) === undefined) return undefined;
  if (record.named.some((named) => named.name === name)) {
    const list = record.named.map((named) => (named.name === name ? { name, ...custom } : named));
    return namedChange(list);
  }
  const ratios = setSetting('custom-temperament', record.custom.join(' '), custom.ratios.join(' '));
  if (custom.octave === record.octave) return [ratios];
  return [ratios, setSetting('custom-octave', record.octave, custom.octave)];
}

function isFree(record: TuningRecord, name: string): boolean {
  if (name === '' || TEMPERAMENT_NAMES.includes(name)) return false;
  return !record.named.some((named) => named.name === name);
}

function findNamed(record: TuningRecord, name: string): NamedStandIn | undefined {
  return record.named.find((named) => named.name === name);
}

// Music's meantone with 19 steps stands in as equal steps: the tool only shows what music gives.
/** A stand-in for music's `music.tuning` service, reading and changing `record`. */
export function fakeTuning(record: TuningRecord): MusicTuningService {
  return {
    temperamentNames: () => TEMPERAMENT_NAMES,
    namedTemperaments: () => record.named.map(({ name }) => name),
    writtenRatiosOf: (name) => (name === 'just' ? JUST_RATIOS : undefined),
    ratiosOf: (name) => {
      const count = EQUAL_STEP_COUNTS[name];
      if (count === undefined) return undefined;
      return Array.from({ length: count }, (_unused, step) => 2 ** (step / count));
    },
    customTemperament: (name) =>
      findNamed(record, name) ?? { ratios: record.custom, octave: record.octave },
    // Music's own hertz for C4 in just intonation, else equal temperament from A4 at 440 Hz.
    baseHertz: (name, base) =>
      name === 'just' && base.name === 'C' && base.octave === 4
        ? JUST_C4_HZ
        : PITCHES.hertzOfSemitones(PITCHES.semitonesOf(base) ?? 0),
    customTemperamentChanges: (name, custom) => customChanges(record, name, custom),
    newTemperamentChanges: (name, custom) => {
      if (!isFree(record, name) || readRatios(custom) === undefined) return undefined;
      return namedChange([...record.named, { name, ...custom }]);
    },
    renameTemperamentChanges: (name, newName) => {
      if (findNamed(record, name) === undefined || !isFree(record, newName)) return undefined;
      const list = record.named.map((named) =>
        named.name === name ? { ...named, name: newName } : named,
      );
      return namedChange(list);
    },
  };
}

/** Applies one of the stand-in's changes to `record`, as the Program would. */
export function applyTuningChange(change: Change, record: TuningRecord): void {
  if (change.kind === 'setPluginData') {
    // Cast: only this stand-in makes these changes, always with a list of named temperaments.
    record.named = (change.after as { temperaments: NamedStandIn[] }).temperaments;
    return;
  }
  if (change.kind !== 'setSetting' || typeof change.after !== 'string') return;
  if (change.setting === 'custom-temperament') record.custom = change.after.split(' ');
  if (change.setting === 'custom-octave') record.octave = change.after;
}
