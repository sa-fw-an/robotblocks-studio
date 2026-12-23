import { settingValue, storedValue } from '@rbs/app';
import { pluginOfName } from '@rbs/plugin-api';
import type { PlainObject, PlainValue, Project, SettingDefinition } from '@rbs/plugin-api';

/** Where a setting's value can come from, besides its default. */
export type SettingSources = {
  userValues: Readonly<Record<string, PlainValue>>;
  // Grouped by owner, like a project's settings.
  presetSettings: Readonly<Record<string, PlainObject>>;
  project: Project;
};

/** A setting's value: the project's or the user's, else the preset's, else the default. Broken values are skipped. */
export function readJoinedSetting(
  fullName: string,
  setting: SettingDefinition,
  sources: SettingSources,
): PlainValue {
  const owner = pluginOfName(fullName);
  const { project } = sources;
  const fromPreset = settingValue(setting, sources.presetSettings[owner]?.[setting.name], project);
  const stored = storedValue(fullName, setting, sources.userValues, project);
  // settingValue gives the stored value back only when it fits the setting, with the choices the project adds.
  const isStoredFine = stored !== undefined && settingValue(setting, stored, project) === stored;
  return isStoredFine ? stored : fromPreset;
}

/** The preset's settings by full name, like `app.textSize`, as the user's values are kept. */
export function presetValuesByFullName(
  presetSettings: Readonly<Record<string, PlainObject>>,
): Record<string, PlainValue> {
  const values: Record<string, PlainValue> = {};
  for (const [owner, ownerValues] of Object.entries(presetSettings)) {
    for (const [name, value] of Object.entries(ownerValues)) values[`${owner}.${name}`] = value;
  }
  return values;
}
