import type { SlotRules } from './slots';

type SettingBasics = {
  name: string;
  // A full text key, like `logic.title`.
  label: string;
  // `user` is kept in this browser; `project` in the project file (03 §12).
  scope: 'user' | 'project';
};

/** A setting a plugin adds: its kind of value, its default and where it is kept (03 §12, 09 §12). */
export type SettingDefinition = SettingBasics &
  (
    | { type: 'yes-no'; default: boolean }
    | { type: 'number'; default: number; rules?: SlotRules }
    | { type: 'text'; default: string }
    | { type: 'choice'; default: string; choices: readonly string[] }
  );
