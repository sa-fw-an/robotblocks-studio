import type { PluginOn } from '@rbs/kernel';
import type { SettingDefinition } from '@rbs/plugin-api';
import { isIconName } from './icons';
import type { IconName } from './icons';

/** One setting in the settings screen, with its full name like `app.theme`. */
export type SettingEntry = { fullName: string; definition: SettingDefinition };

/** One section of the settings screen: the App's General or Look and size, or one plugin's (09 §12). */
export type SettingSection = {
  name: string;
  // A full text key for the section's title.
  title: string;
  icon: IconName;
  group: 'app' | 'plugins';
  entries: SettingEntry[];
};

/** The Project section holds actions, not settings: New project, My projects and the rest (09 §5). */
export const PROJECT_SECTION = 'project';

const APP_SECTIONS: { name: string; icon: IconName; settings: string[] }[] = [
  { name: PROJECT_SECTION, icon: 'file', settings: [] },
  { name: 'general', icon: 'slider', settings: ['app.language', 'app.slowSpeed'] },
  {
    name: 'look',
    icon: 'eye',
    settings: ['app.theme', 'app.textSize', 'app.blockStyle', 'app.blockSize'],
  },
];

/** A plugin's icon, or the plain plugin icon when it names none the window draws. */
export function pluginIcon(icon: string | undefined): IconName {
  return isIconName(icon) ? icon : 'puzzle';
}

function entriesFor(names: string[], definitions: ReadonlyMap<string, SettingDefinition>) {
  return names.flatMap((fullName) => {
    const definition = definitions.get(fullName);
    return definition === undefined ? [] : [{ fullName, definition }];
  });
}

function pluginSection(
  plugin: PluginOn,
  pluginSettings: ReadonlyMap<string, SettingDefinition>,
): SettingSection {
  const prefix = `${plugin.info.name}.`;
  const names = [...pluginSettings.keys()].filter((fullName) => fullName.startsWith(prefix));
  return {
    name: plugin.info.name,
    title: plugin.info.title,
    icon: pluginIcon(plugin.info.icon),
    group: 'plugins',
    entries: entriesFor(names, pluginSettings),
  };
}

/** The settings screen's sections: the App's own first, then one for each plugin that has settings, in load order. */
export function listSettingSections(
  baseSettings: ReadonlyMap<string, SettingDefinition>,
  pluginSettings: ReadonlyMap<string, SettingDefinition>,
  plugins: readonly PluginOn[],
): SettingSection[] {
  const appSections = APP_SECTIONS.map((section): SettingSection => ({
    name: section.name,
    title: `window.settings.sections.${section.name}`,
    icon: section.icon,
    group: 'app',
    entries: entriesFor(section.settings, baseSettings),
  }));
  const pluginSections = plugins
    .map((plugin) => pluginSection(plugin, pluginSettings))
    .filter((section) => section.entries.length > 0);
  return [...appSections, ...pluginSections];
}

/** Where a setting's other words are: beside its label, like a block's `label` and `help` (04 §10). */
export function nearbyTextKey(definition: SettingDefinition, word: string): string {
  const lastDot = definition.label.lastIndexOf('.');
  return `${definition.label.slice(0, lastDot)}.${word}`;
}
