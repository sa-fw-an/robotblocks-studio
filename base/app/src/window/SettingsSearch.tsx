import type { ReactNode } from 'react';
import { Icon, pluginIcon } from '@rbs/plugin-api';
import type { PluginInfo } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { EmptyState } from './EmptyState';
import { SettingRows } from './SettingRows';
import type { SettingsScreenProps } from './SettingsPage';
import { nearbyTextKey, PLUGINS_SECTION } from './setting-sections';
import type { SettingEntry, SettingSection } from './setting-sections';
import { hasSearch, inWordOrder } from './word-order';

/** A section with the settings in it that match a search. */
type FoundSection = { section: SettingSection; entries: SettingEntry[] };

// A setting's own words: its name, and its help line when it has one.
function wordsOf({ definition }: SettingEntry, findText: FindText): string {
  const helpKey = nearbyTextKey(definition, 'help');
  const help = findText(helpKey);
  return `${findText(definition.label)} ${help === helpKey ? '' : help}`.toLowerCase();
}

/** The sections a search finds: one whose name matches with all its settings, else only its matching settings. */
function searchSections(
  sections: readonly SettingSection[],
  search: string,
  findText: FindText,
): FoundSection[] {
  const wanted = search.trim().toLowerCase();
  return sections.flatMap((section) => {
    const isNameFound = findText(section.title).toLowerCase().includes(wanted);
    const entries = isNameFound
      ? section.entries
      : section.entries.filter((entry) => wordsOf(entry, findText).includes(wanted));
    return isNameFound || entries.length > 0 ? [{ section, entries }] : [];
  });
}

type SearchPageProps = SettingsScreenProps & {
  search: string;
  openSection: (name: string, plugin?: string) => void;
};

// The plugins whose name has the words, on or off, A to Z.
function searchPlugins(props: SearchPageProps): PluginInfo[] {
  const { pluginSwitches, hiddenPlugins, search, findText } = props;
  const found = pluginSwitches.list
    .map(({ info }) => info)
    .filter((info) => !hiddenPlugins.has(info.name) && hasSearch(findText(info.title), search));
  return inWordOrder(found, (info) => findText(info.title));
}

type FoundPluginsProps = Pick<SearchPageProps, 'findText' | 'openSection'> & {
  plugins: PluginInfo[];
};

// Each plugin found opens Blocks and tools at its switch.
function FoundPlugins({ plugins, findText, openSection }: FoundPluginsProps): ReactNode {
  return (
    <section className="rbs-settings-found">
      <h4>{findText(`window.settings.sections.${PLUGINS_SECTION}`)}</h4>
      <ul className="rbs-found-plugins">
        {plugins.map((info) => (
          <li key={info.name}>
            <button
              type="button"
              onClick={() => {
                openSection(PLUGINS_SECTION, info.name);
              }}
            >
              <Icon name={pluginIcon(info.icon)} />
              {findText(info.title)}
              <Icon name="chevron" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** While searching: the settings found, under the name of the section each one is in, which opens that section, then the plugins found. */
export function SearchPage(props: SearchPageProps): ReactNode {
  const { findText, openSection } = props;
  const found = searchSections(props.sections, props.search, findText);
  const plugins = searchPlugins(props);
  return (
    <section className="rbs-settings-page">
      <div className="rbs-settings-page-header">
        <h3>{findText('window.settings.search')}</h3>
      </div>
      {found.length === 0 && plugins.length === 0 && (
        <EmptyState icon="settings" words={findText('window.settings.noMatches')} />
      )}
      {found.map(({ section, entries }) => (
        <div key={section.name} className="rbs-settings-found">
          <h4>
            <button
              type="button"
              onClick={() => {
                openSection(section.name);
              }}
            >
              <Icon name={section.icon} />
              {findText(section.title)}
              <Icon name="chevron" />
            </button>
          </h4>
          <SettingRows {...props} entries={entries} resetCount={0} />
        </div>
      ))}
      {plugins.length > 0 && <FoundPlugins {...props} plugins={plugins} />}
    </section>
  );
}
