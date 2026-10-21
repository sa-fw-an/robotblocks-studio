import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import type { AppStorage } from '../storage';
import type { Database } from './database';

function isPlainValue(value: unknown): value is PlainValue {
  if (value === null) return true;
  if (['string', 'number', 'boolean'].includes(typeof value)) return true;
  if (Array.isArray(value)) return value.every(isPlainValue);
  if (typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return false;
  return Object.values(value).every(isPlainValue);
}

function isPlainObject(value: unknown): value is PlainObject {
  return (
    isPlainValue(value) && typeof value === 'object' && value !== null && !Array.isArray(value)
  );
}

async function readUserSettings(database: Database): Promise<Record<string, PlainValue>> {
  const settings: Record<string, PlainValue> = {};
  for (const [name, value] of await database.readAll('settings')) {
    if (isPlainValue(value)) settings[name] = value;
  }
  return settings;
}

async function readViewState(
  database: Database,
  projectId: string,
): Promise<PlainObject | undefined> {
  const viewState = await database.read('viewState', projectId);
  return isPlainObject(viewState) ? viewState : undefined;
}

/** User settings and view state in browser storage: everything AppStorage asks for except the save state. */
export function makeUserSettings(database: Database): Omit<AppStorage, 'onSaveState'> {
  return {
    readUserSettings: () => readUserSettings(database),
    writeUserSetting: (name, value) => database.write([{ store: 'settings', key: name, value }]),
    readViewState: (projectId) => readViewState(database, projectId),
    writeViewState: (projectId, viewState) =>
      database.write([{ store: 'viewState', key: projectId, value: viewState }]),
  };
}
