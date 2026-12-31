import { isPlainObject } from '@rbs/plugin-api';
import type { Change, PlainObject, PlainValue, Project } from '@rbs/plugin-api';

/** Music's plugin data in the project: the mutes, the mix and the named temperaments. Empty when there is none. */
export function readMusicData(project: Project): PlainObject {
  const data = project.pluginData.music;
  return isPlainObject(data) ? data : {};
}

/** The change that saves these fields and keeps music's other ones. An undefined field is taken out, and empty data too. */
export function musicDataChange(
  project: Project,
  fields: Record<string, PlainValue | undefined>,
): Change {
  const entries = Object.entries({ ...readMusicData(project), ...fields });
  const after = Object.fromEntries(
    entries.flatMap(([field, value]) => (value === undefined ? [] : [[field, value] as const])),
  );
  const change = {
    kind: 'setPluginData' as const,
    plugin: 'music',
    before: project.pluginData.music,
  };
  return Object.keys(after).length === 0 ? change : { ...change, after };
}
