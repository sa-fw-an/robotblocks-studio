import { findNeedsThatAreOff, findPluginsThatNeed } from '@rbs/kernel';
import type { PluginInfo } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { fillWords } from '../window/language-files';

/** What the Plugins screen knows about the plugins: all of them, the ones on, and the ones the open project uses. */
export type PluginState = {
  catalog: readonly PluginInfo[];
  on: readonly string[];
  usedByProject: readonly string[];
  findText: FindText;
};

/** A question asked before a toggle: its lines, and the plugins Yes turns on or off (03 §11.1). */
export type ToggleQuestion = { lines: string[]; plugins: string[]; isTurningOn: boolean };

/** A plugin's title in the current language, from its label (03 §4.1). */
function titleOf(state: PluginState, plugin: string): string {
  const info = state.catalog.find((candidate) => candidate.name === plugin);
  return info === undefined ? plugin : state.findText(info.title);
}

/** Plugin titles as one list in words, like "Paint, Poems and Rhymes". */
export function listTitles(state: PluginState, plugins: readonly string[]): string {
  // The page's language is set from the language setting (09 §9.3).
  const list = new Intl.ListFormat(document.documentElement.lang || undefined);
  return list.format(plugins.map((plugin) => titleOf(state, plugin)));
}

/** Asks first when turning a plugin on also turns on needs that are off, else gives undefined (03 §11.1). */
export function askBeforeTurningOn(state: PluginState, plugin: string): ToggleQuestion | undefined {
  const needs = findNeedsThatAreOff(state.catalog, state.on, plugin);
  if (needs.length === 0) return undefined;
  const words = state.findText('plugins.askTurnOn');
  const line = fillWords(words, {
    plugin: titleOf(state, plugin),
    names: listTitles(state, needs),
  });
  // Only the plugin itself is chosen: its needs come with it, and go when nothing needs them (03 §11.1).
  return { lines: [line], plugins: [plugin], isTurningOn: true };
}

/** Asks first when turning a plugin off also turns off what needs it, or the project uses it (03 §11.1). */
export function askBeforeTurningOff(
  state: PluginState,
  plugin: string,
): ToggleQuestion | undefined {
  const needers = findPluginsThatNeed(state.catalog, state.on, plugin);
  const plugins = [plugin, ...needers];
  const lines: string[] = [];
  if (needers.length > 0) {
    const words = state.findText('plugins.askTurnOff');
    lines.push(
      fillWords(words, { plugin: titleOf(state, plugin), names: listTitles(state, needers) }),
    );
  }
  if (plugins.some((name) => state.usedByProject.includes(name))) {
    lines.push(state.findText('plugins.placeholders'));
  }
  return lines.length === 0 ? undefined : { lines, plugins, isTurningOn: false };
}

/** Asks first when turning every plugin off turns off one the open project uses, else gives undefined (03 §11.1). */
export function askBeforeTurningAllOff(state: PluginState): ToggleQuestion | undefined {
  const plugins = [...state.on];
  if (!plugins.some((name) => state.usedByProject.includes(name))) return undefined;
  return { lines: [state.findText('plugins.placeholders')], plugins, isTurningOn: false };
}
