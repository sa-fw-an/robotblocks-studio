import type { PlainValue, Project, SettingDefinition, SlotRules } from '@rbs/plugin-api';

function isAllowedNumber(value: PlainValue, rules: SlotRules = {}): boolean {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  return value >= (rules.min ?? -Infinity) && value <= (rules.max ?? Infinity);
}

function isAllowed(definition: SettingDefinition, value: PlainValue): boolean {
  switch (definition.type) {
    case 'yes-no':
      return typeof value === 'boolean';
    case 'text':
      return typeof value === 'string';
    case 'choice':
      return typeof value === 'string' && definition.choices.includes(value);
    case 'number':
      return isAllowedNumber(value, definition.rules);
  }
}

/** A stored value if it fits the setting, or else its default: unknown or broken values are ignored (03 §12). */
export function settingValue(
  definition: SettingDefinition,
  stored: PlainValue | undefined,
): PlainValue {
  if (stored !== undefined && isAllowed(definition, stored)) return stored;
  return definition.default;
}

/** Where a setting is kept: the user's values by full name, or the project's settings grouped by owner (05 §3). */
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
