import { choicesNow } from '@rbs/plugin-api';
import type { PlainValue, Project, SettingDefinition, SlotRules } from '@rbs/plugin-api';

function isAllowedNumber(value: PlainValue, rules: SlotRules = {}): boolean {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  return value >= (rules.min ?? -Infinity) && value <= (rules.max ?? Infinity);
}

function isAllowed(definition: SettingDefinition, value: PlainValue, project?: Project): boolean {
  switch (definition.type) {
    case 'yes-no':
      return typeof value === 'boolean';
    case 'text':
      return typeof value === 'string';
    case 'choice':
      if (typeof value !== 'string') return false;
      return (
        project === undefined ? definition.choices : choicesNow(definition, project)
      ).includes(value);
    case 'number':
      return isAllowedNumber(value, definition.rules);
  }
}

// Without the project, a choice setting's value must be one of its fixed choices.
/** A stored value if it fits the setting, or else its default: unknown or broken values are ignored. Pass the project to allow the choices its plugin adds from it. */
export function settingValue(
  definition: SettingDefinition,
  stored: PlainValue | undefined,
  project?: Project,
): PlainValue {
  if (stored !== undefined && isAllowed(definition, stored, project)) return stored;
  return definition.default;
}

/** Where a setting is kept: the user's values by full name, or the project's settings grouped by owner. */
export function storedValue(
  fullName: string,
  definition: SettingDefinition,
  userValues: Readonly<Record<string, PlainValue>>,
  project: Project,
): PlainValue | undefined {
  if (definition.scope === 'user') return userValues[fullName];
  const [owner = ''] = fullName.split('.');
  return project.settings[owner]?.[definition.name];
}
