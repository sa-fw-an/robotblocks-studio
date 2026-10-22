import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';

const PRESET_FORMAT = 'rbs-preset';
const PRESET_FORMAT_VERSION = 1;

/** Which of one plugin's blocks a preset shows, by short name: only these, or all but these (03 §10.1). */
export type BlockChoice = { only: string[] } | { hide: string[] };

/** A preset: the plugins it picks, which of their blocks show, and starting settings. Only data, never code (03 §10). */
export type Preset = {
  id: string;
  name: string;
  plugins: string[];
  // Plugins not listed show all their blocks.
  blocks: Record<string, BlockChoice>;
  // Grouped by owner like a project's settings; the base's own are under `app` (05 §3.3).
  settings: Record<string, PlainObject>;
};

/** The user's own changes, kept on top of the preset, so a better shipped preset still reaches them (03 §11.3). */
export type PresetChanges = { pluginsOn: string[]; pluginsOff: string[] };

function textList(value: PlainValue | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

// A preset with both lists uses `only` (03 §10.2).
function readBlockChoice(value: PlainValue): BlockChoice | undefined {
  if (!isPlainObject(value)) return undefined;
  if (value.only !== undefined) return { only: textList(value.only) };
  if (value.hide !== undefined) return { hide: textList(value.hide) };
  return undefined;
}

function readBlocks(value: PlainValue | undefined): Record<string, BlockChoice> {
  const blocks: Record<string, BlockChoice> = {};
  if (!isPlainObject(value)) return blocks;
  for (const [plugin, choice] of Object.entries(value)) {
    const read = readBlockChoice(choice);
    if (read !== undefined) blocks[plugin] = read;
  }
  return blocks;
}

function readSettings(value: PlainValue | undefined): Record<string, PlainObject> {
  const settings: Record<string, PlainObject> = {};
  if (!isPlainObject(value)) return settings;
  for (const [owner, values] of Object.entries(value)) {
    if (isPlainObject(values)) settings[owner] = values;
  }
  return settings;
}

/** Reads a preset kept as plain data, like one in browser storage. Throws if it isn't a preset; drops parts it can't read, so an older app still opens it (03 §10.2). */
export function readPreset(file: PlainValue): Preset {
  if (!isPlainObject(file)) throw new Error('A preset file must hold one JSON object');
  if (file.format !== PRESET_FORMAT || file.formatVersion !== PRESET_FORMAT_VERSION) {
    throw new Error(`This is not a ${PRESET_FORMAT} file of version ${PRESET_FORMAT_VERSION}`);
  }
  if (typeof file.id !== 'string' || typeof file.name !== 'string') {
    throw new Error('A preset file needs an id and a name');
  }
  return {
    id: file.id,
    name: file.name,
    plugins: textList(file.plugins),
    blocks: readBlocks(file.blocks),
    settings: readSettings(file.settings),
  };
}

/** Reads a preset file's text. Throws if it isn't a preset file (03 §10.1). */
export function readPresetFile(text: string): Preset {
  // JSON.parse only ever makes plain values; this is the file's checked boundary.
  return readPreset(JSON.parse(text) as PlainValue);
}

/** A preset as the plain data of its file: what a preset file and browser storage hold (03 §10.1). */
export function presetFileData(preset: Preset): PlainObject {
  return {
    format: PRESET_FORMAT,
    formatVersion: PRESET_FORMAT_VERSION,
    id: preset.id,
    name: preset.name,
    plugins: [...preset.plugins],
    blocks: structuredClone(preset.blocks),
    settings: structuredClone(preset.settings),
  };
}

/** A preset file's text, laid out for people to read. */
export function writePresetFile(preset: Preset): string {
  return `${JSON.stringify(presetFileData(preset), null, 2)}\n`;
}

/** A teacher's own preset: the chosen preset with the user's changes on top, as one complete preset (03 §11.5). */
export function makeCustomPreset(preset: Preset, changes: PresetChanges, name: string): Preset {
  const words = name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return {
    id: `custom-${words === '' ? 'preset' : words}`,
    name,
    plugins: choosePlugins(preset, changes),
    blocks: structuredClone(preset.blocks),
    settings: structuredClone(preset.settings),
  };
}

/** Reads the user's stored changes. A part that isn't a list of names is ignored (03 §12). */
export function readPresetChanges(value: PlainValue | undefined): PresetChanges {
  if (!isPlainObject(value)) return { pluginsOn: [], pluginsOff: [] };
  return { pluginsOn: textList(value.pluginsOn), pluginsOff: textList(value.pluginsOff) };
}

/** The plugins to switch on: the preset's, with the user's changes on top. The Kernel adds their needs (03 §8.1). */
export function choosePlugins(preset: Preset, changes: PresetChanges): string[] {
  const chosen = preset.plugins.filter((plugin) => !changes.pluginsOff.includes(plugin));
  const added = changes.pluginsOn.filter((plugin) => !chosen.includes(plugin));
  return [...chosen, ...added];
}

/** Whether a block shows in the palette. Hidden blocks still load and run (03 §10.2). */
export function isBlockShown(preset: Preset, fullName: string): boolean {
  const [plugin = '', ...rest] = fullName.split('.');
  const choice = preset.blocks[plugin];
  if (choice === undefined) return true;
  const shortName = rest.join('.');
  return 'only' in choice ? choice.only.includes(shortName) : !choice.hide.includes(shortName);
}
