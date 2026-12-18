import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { EmptyState } from './EmptyState';
import { SettingRows } from './SettingRows';
import type { SettingsScreenProps } from './SettingsPage';
import { ServerRow } from './ServerRow';
import { GENERAL_SECTION, nearbyTextKey } from './setting-sections';
import type { SettingEntry, SettingSection } from './setting-sections';

/** A section with the settings in it that match a search, and whether General's server row matches too. */
type FoundSection = { section: SettingSection; entries: SettingEntry[]; hasServer: boolean };

// A setting's own words: its name, and its help line when it has one.
function wordsOf({ definition }: SettingEntry, findText: FindText): string {
  const helpKey = nearbyTextKey(definition, 'help');
  const help = findText(helpKey);
  return `${findText(definition.label)} ${help === helpKey ? '' : help}`.toLowerCase();
}

// The server row isn't a plain setting, so its own words are searched here: its name and its help line.
function isServerFound(section: SettingSection, wanted: string, findText: FindText): boolean {
  if (section.name !== GENERAL_SECTION) return false;
  const words = `${findText('window.settings.server.label')} ${findText('window.settings.server.help')}`;
  return words.toLowerCase().includes(wanted);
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
    const hasServer = section.name === GENERAL_SECTION && isNameFound;
    const found = {
      section,
      entries,
      hasServer: hasServer || isServerFound(section, wanted, findText),
    };
    return isNameFound || entries.length > 0 || found.hasServer ? [found] : [];
  });
}

type SearchPageProps = SettingsScreenProps & {
  search: string;
  openSection: (name: string) => void;
};

/** While searching: the settings found, under the name of the section each one is in, which opens that section. */
export function SearchPage(props: SearchPageProps): ReactNode {
  const { findText, openSection } = props;
  const found = searchSections(props.sections, props.search, findText);
  return (
    <section className="rbs-settings-page">
      <div className="rbs-settings-page-header">
        <h3>{findText('window.settings.search')}</h3>
      </div>
      {found.length === 0 && (
        <EmptyState icon="settings" words={findText('window.settings.noMatches')} />
      )}
      {found.map(({ section, entries, hasServer }) => (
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
          {hasServer && <ServerRow {...props} />}
        </div>
      ))}
    </section>
  );
}
