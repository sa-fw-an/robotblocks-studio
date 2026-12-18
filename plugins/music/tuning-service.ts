import type { Change, PluginApi, SettingDefinition } from '@rbs/plugin-api';
import {
  findNamedTemperament,
  isTemperamentNameFree,
  namedTemperamentsChange,
  readNamedTemperaments,
} from './named-temperaments';
import type { NamedTemperament } from './named-temperaments';
import { settingsOfApi } from './player';
import info from './plugin';
import type { CustomTemperament, MusicTuningService } from './services';
import {
  CUSTOM_OCTAVE_SETTING,
  CUSTOM_TEMPERAMENT_SETTING,
  readCustomTemperament,
} from './settings';
import { renamedUses } from './temperament-renames';
import { ratiosOf, readCustomRatios, TEMPERAMENT_NAMES, writtenRatiosOf } from './temperaments';
import type { CustomTemperamentText } from './temperaments';
import { defaultTuning, temperamentOf } from './thread-state';
import { tunedHertz } from './tuned-hertz';

function wordsOf(text: string): string[] {
  return text.trim().split(/[\s,]+/);
}

function asText({ ratios, octave }: CustomTemperament): CustomTemperamentText {
  return { ratios: ratios.join(' '), octave };
}

function setSetting(api: PluginApi, setting: SettingDefinition, after: string): Change {
  const saved = api.program.read().settings[info.name]?.[setting.name];
  return { kind: 'setSetting', plugin: info.name, setting: setting.name, before: saved, after };
}

// A saved temperament that can't be read plays as equal temperament, so the tool starts again from the default.
function readCustom(api: PluginApi): CustomTemperament {
  const saved = readCustomTemperament(api.settings);
  const custom =
    readCustomRatios(saved) === undefined
      ? { ratios: CUSTOM_TEMPERAMENT_SETTING.default, octave: CUSTOM_OCTAVE_SETTING.default }
      : saved;
  return { ratios: wordsOf(custom.ratios), octave: custom.octave.trim() };
}

// The octave is only written when it changes, so a project that never changes it keeps 2/1 by default.
function customSettingChanges(api: PluginApi, custom: CustomTemperament): Change[] {
  const after = asText(custom);
  const changes = [setSetting(api, CUSTOM_TEMPERAMENT_SETTING, after.ratios)];
  if (custom.octave !== api.settings.read(CUSTOM_OCTAVE_SETTING)) {
    changes.push(setSetting(api, CUSTOM_OCTAVE_SETTING, custom.octave));
  }
  return changes;
}

// Every named temperament stays in its place; only the one by `name` is replaced.
function replaceNamed(api: PluginApi, name: string, changed: NamedTemperament): Change[] {
  const project = api.program.read();
  const saved = readNamedTemperaments(project);
  if (!saved.some((temperament) => temperament.name === name)) return [];
  const list = saved.map((temperament) => (temperament.name === name ? changed : temperament));
  return [namedTemperamentsChange(project, list)];
}

function customChanges(api: PluginApi, name: string, custom: CustomTemperament) {
  const after = asText(custom);
  if (readCustomRatios(after) === undefined) return undefined;
  const named = findNamedTemperament(api.program.read(), name);
  if (named === undefined) return customSettingChanges(api, custom);
  return replaceNamed(api, name, { name, ...after });
}

function newChanges(api: PluginApi, name: string, custom: CustomTemperament) {
  const project = api.program.read();
  const saved = readNamedTemperaments(project);
  const after = asText(custom);
  if (!isTemperamentNameFree(name, saved) || readCustomRatios(after) === undefined) {
    return undefined;
  }
  return [namedTemperamentsChange(project, [...saved, { name, ...after }])];
}

// Blocks and the setting that name it follow the new name, in the same edit step.
function renameChanges(api: PluginApi, name: string, newName: string) {
  const project = api.program.read();
  const named = findNamedTemperament(project, name);
  const saved = readNamedTemperaments(project);
  if (named === undefined || !isTemperamentNameFree(newName, saved)) return undefined;
  return [
    ...replaceNamed(api, name, { ...named, name: newName }),
    ...renamedUses(project, name, newName),
  ];
}

/** Makes the `music.tuning` service, which reads and changes the project's custom temperaments. */
export function makeTuningService(api: PluginApi): MusicTuningService {
  const findNamed = (name: string) => findNamedTemperament(api.program.read(), name);
  return {
    temperamentNames: () => TEMPERAMENT_NAMES,
    namedTemperaments: () => readNamedTemperaments(api.program.read()).map(({ name }) => name),
    writtenRatiosOf,
    ratiosOf: (name) => {
      const named = findNamed(name);
      if (named !== undefined) return readCustomRatios(named);
      return ratiosOf(name, readCustomTemperament(api.settings));
    },
    customTemperament: (name) => {
      const named = findNamed(name);
      if (named === undefined) return readCustom(api);
      return { ratios: wordsOf(named.ratios), octave: named.octave.trim() };
    },
    customTemperamentChanges: (name, custom) => customChanges(api, name, custom),
    newTemperamentChanges: (name, custom) => newChanges(api, name, custom),
    renameTemperamentChanges: (name, newName) => renameChanges(api, name, newName),
    // Worked out as a note on the base pitch plays, so the tool's steps sound as the blocks do.
    baseHertz: (name, base) => {
      const named = findNamed(name);
      const choice = named === undefined ? { name, base } : { name, base, custom: named };
      const temperament = temperamentOf(api.settings, choice);
      return tunedHertz(base, { ...defaultTuning(settingsOfApi(api)), temperament });
    },
  };
}
