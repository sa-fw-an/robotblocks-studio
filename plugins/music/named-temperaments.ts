import { isList, isPlainObject } from '@rbs/plugin-api';
import type { Change, PlainValue, Project } from '@rbs/plugin-api';
import type { TemperamentChoice } from './memory';
import type { PitchValue } from './pitch-names';
import { readCustomRatios, TEMPERAMENT_NAMES } from './temperaments';
import type { CustomTemperamentText } from './temperaments';

/** A custom temperament the project keeps by its own name, like `my tuning`, as people write it. */
export type NamedTemperament = { name: string } & CustomTemperamentText;

/** Whether a new temperament may take this name: not empty, no space at either end, not one of music's own names, and not taken. */
export function isTemperamentNameFree(name: string, saved: readonly NamedTemperament[]): boolean {
  if (name.trim() === '' || name.trim() !== name) return false;
  // Music's own names always mean music's own temperaments, so `set-temperament` is never in doubt.
  if (TEMPERAMENT_NAMES.includes(name)) return false;
  return !saved.some((temperament) => temperament.name === name);
}

function readEntry(entry: PlainValue): NamedTemperament | undefined {
  if (!isPlainObject(entry)) return undefined;
  const { name, ratios, octave } = entry;
  if (typeof name !== 'string' || typeof ratios !== 'string' || typeof octave !== 'string') {
    return undefined;
  }
  return { name, ratios, octave };
}

// Plugin data comes from a project file, so an entry is left out when its name is not free or music can't read its ratios.
/** The named temperaments in music's plugin data, in the order they were made. */
export function readNamedTemperaments(project: Project): NamedTemperament[] {
  const data = project.pluginData.music;
  const saved = isPlainObject(data) && isList(data.temperaments) ? data.temperaments : [];
  const read: NamedTemperament[] = [];
  for (const entry of saved) {
    const temperament = readEntry(entry);
    if (temperament === undefined || !isTemperamentNameFree(temperament.name, read)) continue;
    if (readCustomRatios(temperament) !== undefined) read.push(temperament);
  }
  return read;
}

/** The project's temperament of this name, or undefined when it has none. */
export function findNamedTemperament(project: Project, name: string): NamedTemperament | undefined {
  return readNamedTemperaments(project).find((temperament) => temperament.name === name);
}

/** The temperament a name chooses from a base pitch, as `set-temperament` or the setting names it: a named one brings its ratios and octave. */
export function choiceByName(project: Project, name: string, base: PitchValue): TemperamentChoice {
  const named = findNamedTemperament(project, name);
  if (named === undefined) return { name, base };
  return { name, base, custom: { ratios: named.ratios, octave: named.octave } };
}

/** The change that saves this list of named temperaments, in one `setPluginData` that keeps music's other plugin data. */
export function namedTemperamentsChange(
  project: Project,
  temperaments: readonly NamedTemperament[],
): Change {
  const before = project.pluginData.music;
  const others = isPlainObject(before) ? before : {};
  const saved = temperaments.map(({ name, ratios, octave }) => ({ name, ratios, octave }));
  return {
    kind: 'setPluginData',
    plugin: 'music',
    before,
    after: { ...others, temperaments: saved },
  };
}
