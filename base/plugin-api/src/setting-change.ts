import type { Change } from './edit-steps';
import type { PlainValue } from './plain-value';
import type { Project } from './project';

/** The change that gives a plugin's project setting a new value, or its default again for `undefined`. */
export function settingChange(
  project: Project,
  plugin: string,
  setting: string,
  after: PlainValue | undefined,
): Change {
  const before = project.settings[plugin]?.[setting];
  return { kind: 'setSetting', plugin, setting, before, after };
}
