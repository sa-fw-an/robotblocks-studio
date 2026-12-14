import type { SavePoint } from './save-point';

function read(value: object, field: string): unknown {
  return Reflect.get(value, field);
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasTexts(value: object, fields: string[]): boolean {
  return fields.every((field) => typeof read(value, field) === 'string');
}

function isStoredAsset(asset: unknown): boolean {
  return isObject(asset) && hasTexts(asset, ['hash', 'name', 'type']);
}

// Only the parts the tool and a restore read straight away: the edit step checks the blocks themselves.
function isStoredProject(project: unknown): boolean {
  if (!isObject(project) || !hasTexts(project, ['id'])) return false;
  if (typeof read(project, 'format') !== 'number') return false;
  const lists = [read(project, 'stacks'), read(project, 'plugins')];
  const objects = [read(project, 'blocks'), read(project, 'settings'), read(project, 'pluginData')];
  if (!lists.every(Array.isArray) || !objects.every(isObject)) return false;
  const assets = read(project, 'assets');
  return Array.isArray(assets) && assets.every(isStoredAsset);
}

/** Whether a record from the browser is a whole save point. Another version of the app may have written it, so a bad one is skipped. */
export function isStoredSavePoint(value: unknown): value is SavePoint {
  if (!isObject(value) || !hasTexts(value, ['id', 'name', 'made'])) return false;
  return isStoredProject(read(value, 'project'));
}
