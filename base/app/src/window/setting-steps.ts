import { pluginOfName } from '@rbs/plugin-api';
import type { Change, EditStep, PlainValue, Project } from '@rbs/plugin-api';
import type { SettingEntry } from './setting-sections';

// A project setting is kept under its owner, like `stage` for `stage.background`.
function settingChange(
  fullName: string,
  name: string,
  after: PlainValue | undefined,
  project: Project,
): Change {
  const owner = pluginOfName(fullName);
  const before = project.settings[owner]?.[name];
  return { kind: 'setSetting', plugin: owner, setting: name, before, after };
}

/** The edit step that changes one project setting from Settings, so undo takes it back. */
export function changeSettingStep(
  { fullName, definition }: SettingEntry,
  value: PlainValue,
  project: Project,
): EditStep {
  return {
    label: 'window.settings.steps.change',
    source: 'user',
    changes: [settingChange(fullName, definition.name, value, project)],
    focus: [],
  };
}

/** The edit step that clears a section's project settings, so each one goes back to its default. None when all are clear. */
export function resetSettingsStep(
  entries: readonly SettingEntry[],
  project: Project,
): EditStep | undefined {
  const changes = entries
    .filter(({ fullName, definition }) => {
      if (definition.scope !== 'project') return false;
      return project.settings[pluginOfName(fullName)]?.[definition.name] !== undefined;
    })
    .map(({ fullName, definition }) =>
      settingChange(fullName, definition.name, undefined, project),
    );
  if (changes.length === 0) return undefined;
  return { label: 'window.settings.steps.reset', source: 'user', changes, focus: [] };
}
