import type { ProjectAsset } from '@rbs/plugin-api';
import { fieldsOf } from './read-answers';

// The base checks a whole step when it takes it in. These read the two parts this plugin needs before that.

function readAsset(value: unknown): ProjectAsset | undefined {
  const { id, name, type, size, hash, file } = fieldsOf(value) ?? {};
  if (typeof id !== 'string' || typeof name !== 'string' || typeof type !== 'string') {
    return undefined;
  }
  if (typeof size !== 'number' || typeof hash !== 'string' || typeof file !== 'string') {
    return undefined;
  }
  return { id, name, type, size, hash, file };
}

/** The pictures and sounds a step from someone else adds. */
export function filesInStep(step: unknown): ProjectAsset[] {
  const changes = fieldsOf(step)?.changes;
  if (!Array.isArray(changes)) return [];
  return changes
    .map((change) => readAsset(fieldsOf(change)?.asset))
    .filter((asset) => asset !== undefined);
}

/** The block a step is about; undefined when it names none. */
export function blockInStep(step: unknown): string | undefined {
  const focus = fieldsOf(step)?.focus;
  const first: unknown = Array.isArray(focus) ? focus[0] : undefined;
  return typeof first === 'string' ? first : undefined;
}

function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // Broken text names no files. Opening the project then says what is wrong.
    return undefined;
  }
}

/** The pictures and sounds a project's text names. */
export function filesInProject(projectText: string): ProjectAsset[] {
  const assets = fieldsOf(readJson(projectText))?.assets;
  if (!Array.isArray(assets)) return [];
  return assets.map(readAsset).filter((asset) => asset !== undefined);
}
