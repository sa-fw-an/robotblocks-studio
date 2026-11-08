import type { SlotRules } from './slots';

type SettingBasics = {
  name: string;
  // A full text key, like `logic.title`.
  label: string;
  // `user` is kept in this browser; `project` in the project file.
  scope: 'user' | 'project';
};

/** A setting a plugin adds: its kind of value, its default and where it is kept. */
export type SettingDefinition = SettingBasics &
  (
    | { type: 'yes-no'; default: boolean }
    | { type: 'number'; default: number; rules?: SlotRules }
    | { type: 'text'; default: string }
    | { type: 'choice'; default: string; choices: readonly string[] }
  );

/** Reading and changing this plugin's own settings. */
export type SettingsApi = {
  /** The value now: the project's or the user's, else the preset's, else the default. Pass one of the plugin's own settings. */
  read<Setting extends SettingDefinition>(setting: Setting): Setting['default'];
  /** Changes one of the plugin's own user settings and stores it, like a tour's "Don't show again". A project setting throws: it changes only by an edit step. */
  change<Setting extends SettingDefinition>(setting: Setting, value: Setting['default']): void;
};
