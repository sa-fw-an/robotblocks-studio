import type { PlainValue, SettingDefinition } from '@rbs/plugin-api';
import type { BlockStyle } from '../themes/theme';
import { settingValue } from './setting-value';

const THEME: SettingDefinition = {
  name: 'theme',
  label: 'window.settings.theme.label',
  scope: 'user',
  type: 'choice',
  default: 'light',
  choices: ['light', 'dark', 'high-contrast', 'system'],
};

// Its choices are the languages the base has words for.
function languageSetting(languages: readonly string[]): SettingDefinition {
  return {
    name: 'language',
    label: 'window.settings.language.label',
    scope: 'user',
    type: 'choice',
    default: 'en',
    choices: languages,
  };
}

const TEXT_SIZE: SettingDefinition = {
  name: 'textSize',
  label: 'window.settings.textSize.label',
  scope: 'user',
  type: 'choice',
  default: 'normal',
  choices: ['small', 'normal', 'large', 'extra-large'],
};

const BLOCK_STYLE: SettingDefinition = {
  name: 'blockStyle',
  label: 'window.settings.blockStyle.label',
  scope: 'user',
  type: 'choice',
  default: 'soft',
  choices: ['soft', 'classic'],
};

const BLOCK_SIZE: SettingDefinition = {
  name: 'blockSize',
  label: 'window.settings.blockSize.label',
  scope: 'user',
  type: 'choice',
  default: 'normal',
  choices: ['normal', 'large', 'extra-large'],
};

const SLOW_SPEED: SettingDefinition = {
  name: 'slowSpeed',
  label: 'window.settings.slowSpeed.label',
  scope: 'user',
  type: 'number',
  default: 0.5,
  rules: { min: 0.1, max: 2 },
};

// Empty means the address the app was built with, if any.
const SERVER_ADDRESS: SettingDefinition = {
  name: 'serverAddress',
  label: 'window.settings.serverAddress.label',
  scope: 'user',
  type: 'text',
  default: '',
};

/** The App's own settings, by full name like `app.theme`. A language is a choice when the base has its file. */
export function listBaseSettings(languages: readonly string[]): Map<string, SettingDefinition> {
  const definitions = [
    THEME,
    languageSetting(languages),
    TEXT_SIZE,
    BLOCK_STYLE,
    BLOCK_SIZE,
    SLOW_SPEED,
    SERVER_ADDRESS,
  ];
  return new Map(definitions.map((definition) => [`app.${definition.name}`, definition]));
}

/** The App's own settings as they are now, each one checked against its definition. */
export type BaseSettingValues = {
  theme: string;
  language: string;
  textSize: string;
  blockStyle: BlockStyle;
  blockSize: string;
  slowSpeed: number;
};

// A choice setting's value is always one of its choices, which are words.
function readChoice(definition: SettingDefinition, stored: PlainValue | undefined): string {
  const value = settingValue(definition, stored);
  return typeof value === 'string' ? value : '';
}

/** Reads the App's own settings from the user's stored values, using the default for any that is missing or broken. */
export function readBaseSettings(
  userValues: Readonly<Record<string, PlainValue>>,
  languages: readonly string[],
): BaseSettingValues {
  const slowSpeed = settingValue(SLOW_SPEED, userValues['app.slowSpeed']);
  return {
    theme: readChoice(THEME, userValues['app.theme']),
    language: readChoice(languageSetting(languages), userValues['app.language']),
    textSize: readChoice(TEXT_SIZE, userValues['app.textSize']),
    blockStyle:
      readChoice(BLOCK_STYLE, userValues['app.blockStyle']) === 'classic' ? 'classic' : 'soft',
    blockSize: readChoice(BLOCK_SIZE, userValues['app.blockSize']),
    slowSpeed: typeof slowSpeed === 'number' ? slowSpeed : 0,
  };
}
