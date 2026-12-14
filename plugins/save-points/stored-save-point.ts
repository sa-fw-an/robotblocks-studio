import type { SavePoint } from './save-point';

/** Whether a record from the browser is a whole save point. Another version of the app may have written it, so a bad one is skipped. */
export function isStoredSavePoint(value: unknown): value is SavePoint {
  if (typeof value !== 'object' || value === null) return false;
  const read = (field: string): unknown => Reflect.get(value, field);
  const hasTexts = ['id', 'projectId', 'name', 'made'].every(
    (field) => typeof read(field) === 'string',
  );
  return hasTexts && typeof read('blockCount') === 'number';
}
