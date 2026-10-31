import { makeFraction } from '@rbs/plugin-api';
import type { PlainObject, Project } from '@rbs/plugin-api';
import { keyOfSettings, keySignature } from './key-signature';
import type { PartState } from './part-events';
import type { PlayedNote } from './played-notes';
import type { ScoreMeter } from './services';

// The music plugin's own defaults, used when a project has no music settings (11 §5.5).
const DEFAULT_TEMPO = 90;
const DEFAULT_METER: ScoreMeter = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };
const DEFAULT_A4 = 440;

function musicSettings(project: Project): PlainObject {
  return project.settings.music ?? {};
}

/** The project's starting tempo, in quarter notes a minute. */
export function tempoOfSetting(project: Project): number {
  const setting = musicSettings(project).tempo;
  return typeof setting === 'number' ? setting : DEFAULT_TEMPO;
}

function meterOfSetting(project: Project): ScoreMeter {
  const setting = musicSettings(project).meter;
  const [beats, value] = typeof setting === 'string' ? setting.split('/') : [];
  if (beats === undefined || value === undefined) return DEFAULT_METER;
  return { beatsPerBar: Number(beats), beatValue: makeFraction(1, Number(value)) };
}

/** The hertz of A4 the project tunes to. */
export function a4OfSetting(project: Project): number {
  const setting = musicSettings(project).a4;
  return typeof setting === 'number' ? setting : DEFAULT_A4;
}

/** A part starts with what its thread set before its first note, else the project's settings. */
export function startOf(project: Project, notes: readonly PlayedNote[]): PartState {
  const first = notes[0]?.change;
  const key = first?.key;
  return {
    key: key === undefined ? keyOfSettings(project) : keySignature(key.tonic, key.mode),
    meter: first?.meter ?? meterOfSetting(project),
    tempo: first?.tempo ?? tempoOfSetting(project),
  };
}
