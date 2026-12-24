export type Fields = Record<string, unknown>;

export function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isListOf(value: unknown, isItem: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.every(isItem);
}

function areFieldsOf(value: unknown, isField: (field: unknown) => boolean): boolean {
  return isFields(value) && Object.values(value).every(isField);
}

export function isOptional(value: unknown, isGiven: (given: unknown) => boolean): boolean {
  return value === undefined || isGiven(value);
}

export const isText = (value: unknown): boolean => typeof value === 'string';
const isNumber = (value: unknown): boolean => typeof value === 'number';
// Past this many px the workspace can't tell places apart, and a drag there would never end.
const FARTHEST_PLACE = 1_000_000_000;

export function isPlace(value: unknown): value is number {
  return typeof value === 'number' && Math.abs(value) <= FARTHEST_PLACE;
}

const isAnything = (): boolean => true;

export function isPluginEntry(value: unknown): boolean {
  return isFields(value) && isText(value.name) && Number.isInteger(value.version);
}

export function isAsset(value: unknown): boolean {
  if (!isFields(value)) return false;
  const texts = [value.id, value.name, value.type, value.hash, value.file];
  return texts.every(isText) && isNumber(value.size);
}

export function isStack(value: unknown): boolean {
  return isFields(value) && isText(value.top) && isPlace(value.x) && isPlace(value.y);
}

// Unknown fields are allowed and kept: a newer app may have written them.
export function isBlock(value: unknown): boolean {
  if (!isFields(value) || !isText(value.name)) return false;
  return (
    isOptional(value.slots, (slots) => areFieldsOf(slots, isAnything)) &&
    isOptional(value.next, isText) &&
    isOptional(value.inside, (inside) => areFieldsOf(inside, isText)) &&
    isOptional(value.collapsed, (collapsed) => typeof collapsed === 'boolean')
  );
}

// Checks every field of a project.json's top level. Values came from JSON.parse, so they are plain data.
export function hasProjectShape(data: Fields): boolean {
  const texts = [data.id, data.title, data.created, data.modified, data.app];
  return (
    texts.every(isText) &&
    isListOf(data.plugins, isPluginEntry) &&
    areFieldsOf(data.settings, isFields) &&
    isFields(data.pluginData) &&
    isListOf(data.assets, isAsset) &&
    isListOf(data.stacks, isStack) &&
    areFieldsOf(data.blocks, isBlock)
  );
}
