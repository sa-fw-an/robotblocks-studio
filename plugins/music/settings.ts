import type { Project, SettingDefinition } from '@rbs/plugin-api';
import { readNamedTemperaments } from './named-temperaments';
import type { SoundNamesService, SoundService } from '../sound/services';
import { MODE_NAMES } from './modes';
import type { SettingsReader } from './player';
import { KEY_NAMES } from './scales';
import { readCustomOctave, readRatioList, TEMPERAMENT_NAMES } from './temperaments';
import type { CustomTemperamentText } from './temperaments';

// Every tempo, from a setting, a slot or a plugged block, is kept to 30–1000 quarter notes per minute.
export const LOWEST_TEMPO = 30;
export const HIGHEST_TEMPO = 1000;
export const DEFAULT_TEMPO = 90;
// A thread's volume, 0 to 100, until a volume block changes it.
export const DEFAULT_VOLUME = 50;

// The starting values a thread uses until a block changes them.
export const TEMPO_SETTING = {
  name: 'tempo',
  label: 'music.settings.tempo.label',
  scope: 'project',
  type: 'number',
  default: DEFAULT_TEMPO,
  rules: { min: LOWEST_TEMPO, max: HIGHEST_TEMPO },
} satisfies SettingDefinition;

export const METER_SETTING = {
  name: 'meter',
  label: 'music.settings.meter.label',
  scope: 'project',
  type: 'choice',
  default: '4/4',
  choices: ['2/4', '3/4', '4/4', '6/8'],
} satisfies SettingDefinition;

export const KEY_SETTING = {
  name: 'key',
  label: 'music.settings.key.label',
  scope: 'project',
  type: 'choice',
  default: 'C',
  choices: KEY_NAMES,
} satisfies SettingDefinition;

export const MODE_SETTING = {
  name: 'mode',
  label: 'music.settings.mode.label',
  scope: 'project',
  type: 'choice',
  default: 'major',
  choices: MODE_NAMES,
} satisfies SettingDefinition;

export const INSTRUMENT_SETTING = {
  name: 'instrument',
  label: 'music.settings.instrument.label',
  scope: 'project',
  type: 'text',
  default: 'sound.electronic-synth',
  pickFrom: (api) => {
    const names = api.services.get<SoundNamesService>('sound.names');
    const instruments = api.services.get<SoundService>('sound').listTunedInstruments();
    const options = instruments.map((instrument) => ({
      value: instrument,
      label: names.nameOf(instrument),
    }));
    return options.sort((first, second) => first.label.localeCompare(second.label));
  },
} satisfies SettingDefinition;

// How much later than written the second half of each beat plays, 0 to 100 (swing-grid.ts).
export const SWING_SETTING = {
  name: 'swing',
  label: 'music.settings.swing.label',
  scope: 'project',
  type: 'number',
  default: 0,
  rules: { min: 0, max: 100 },
} satisfies SettingDefinition;

// How far each note strays from its exact time and volume, 0 to 100 (groove.ts).
export const HUMAN_TOUCH_SETTING = {
  name: 'human-touch',
  label: 'music.settings.human-touch.label',
  scope: 'project',
  type: 'number',
  default: 0,
  rules: { min: 0, max: 100 },
} satisfies SettingDefinition;

export const PITCH_NAMES_SETTING = {
  name: 'pitch-names',
  label: 'music.settings.pitch-names.label',
  scope: 'user',
  type: 'choice',
  default: 'solfege',
  choices: ['solfege', 'letters', 'east-indian'],
} satisfies SettingDefinition;

export const A4_SETTING = {
  name: 'a4',
  label: 'music.settings.a4.label',
  scope: 'project',
  type: 'number',
  default: 440,
  rules: { min: 20, max: 20000 },
} satisfies SettingDefinition;

export const MOVABLE_DO_SETTING = {
  name: 'movable-do',
  label: 'music.settings.movable-do.label',
  scope: 'project',
  type: 'yes-no',
  default: false,
} satisfies SettingDefinition;

export const TEMPERAMENT_SETTING = {
  name: 'temperament',
  label: 'music.settings.temperament.label',
  scope: 'project',
  type: 'choice',
  default: 'equal',
  choices: TEMPERAMENT_NAMES,
  // The project's named temperaments can be chosen too.
  moreChoices: (project: Project) => readNamedTemperaments(project).map(({ name }) => name),
} satisfies SettingDefinition;

// The ratios of each step above the base pitch; it starts as just intonation for people to change.
export const CUSTOM_TEMPERAMENT_SETTING = {
  name: 'custom-temperament',
  label: 'music.settings.custom-temperament.label',
  scope: 'project',
  type: 'text',
  default: '1/1 16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 9/5 15/8',
  isReadable: (text: string) => readRatioList(text) !== undefined,
} satisfies SettingDefinition;

// The ratio the custom temperament repeats at, the octave space; every other temperament repeats at 2/1.
export const CUSTOM_OCTAVE_SETTING = {
  name: 'custom-octave',
  label: 'music.settings.custom-octave.label',
  scope: 'project',
  type: 'text',
  default: '2/1',
  isReadable: (text: string) => readCustomOctave(text) !== undefined,
} satisfies SettingDefinition;

/** The custom temperament's two settings, as saved. */
export function readCustomTemperament(settings: SettingsReader): CustomTemperamentText {
  return {
    ratios: settings.read(CUSTOM_TEMPERAMENT_SETTING),
    octave: settings.read(CUSTOM_OCTAVE_SETTING),
  };
}

export const MUSIC_SETTINGS = [
  TEMPO_SETTING,
  METER_SETTING,
  KEY_SETTING,
  MODE_SETTING,
  INSTRUMENT_SETTING,
  SWING_SETTING,
  HUMAN_TOUCH_SETTING,
  PITCH_NAMES_SETTING,
  A4_SETTING,
  MOVABLE_DO_SETTING,
  TEMPERAMENT_SETTING,
  CUSTOM_TEMPERAMENT_SETTING,
  CUSTOM_OCTAVE_SETTING,
];
