import type { PluginApi } from './api';
import type { DropdownOption } from './dropdown-options';
import type { Project } from './project';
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
    | {
        type: 'text';
        default: string;
        // Values Settings offers in a dropdown instead of a box, each with its words, like every sound by its name.
        pickFrom?: (api: PluginApi) => readonly DropdownOption[];
        // Says whether a project's typed text can be read. A text that can't is marked wrong and not kept.
        isReadable?: (text: string) => boolean;
      }
    | {
        type: 'choice';
        default: string;
        choices: readonly string[];
        // Choices the plugin adds from the project as it is now, after the fixed ones, like names made in it.
        moreChoices?: (project: Project) => readonly string[];
      }
  );

/** A choice setting's choices now: its fixed ones, then any its plugin adds from the project. */
export function choicesNow(
  setting: Extract<SettingDefinition, { type: 'choice' }>,
  project: Project,
): readonly string[] {
  const more = setting.moreChoices?.(project) ?? [];
  return [...setting.choices, ...more.filter((choice) => !setting.choices.includes(choice))];
}

/** Reading and changing this plugin's own settings. */
export type SettingsApi = {
  /** The value now: the project's or the user's, else the preset's, else the default. Pass one of the plugin's own settings. */
  read<Setting extends SettingDefinition>(setting: Setting): Setting['default'];
  /** Changes one of the plugin's own user settings and stores it, like a remembered choice. A project setting throws: it changes only by an edit step. */
  change<Setting extends SettingDefinition>(setting: Setting, value: Setting['default']): void;
};
