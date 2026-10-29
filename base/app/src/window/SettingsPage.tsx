import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { EmptyState } from './EmptyState';
import { SettingRow } from './SettingRow';
import { nearbyTextKey, PROJECT_SECTION } from './setting-sections';
import type { SettingEntry, SettingSection } from './setting-sections';
import { settingValue, storedValue } from './setting-value';
import { useProject } from './use-project';
import type { UserSettings } from './user-settings';

/** What the settings screen needs: its sections, where values are kept, and the language names. */
export type SettingsScreenProps = {
  sections: SettingSection[];
  userSettings: UserSettings;
  project: ProjectSource;
  // Each language the base has words for, by code, with its name in that language (09 §9.1).
  languages: Readonly<Record<string, string>>;
  findText: FindText;
  close: () => void;
  // New project, My projects and the rest: the Project section's page (09 §5).
  projectActions: ReactNode;
};

function matchesSearch(entry: SettingEntry, search: string, findText: FindText): boolean {
  const label = findText(entry.definition.label);
  const help = findText(nearbyTextKey(entry.definition, 'help'));
  return `${label} ${help}`.toLowerCase().includes(search.toLowerCase());
}

type SettingRowsProps = SettingsScreenProps & { entries: SettingEntry[]; resetCount: number };

function SettingRows(props: SettingRowsProps): ReactNode {
  const { entries, resetCount, userSettings, languages, findText } = props;
  const userValues = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const project = useProject(props.project);
  return entries.map(({ fullName, definition }) => (
    <SettingRow
      key={`${fullName}-${resetCount}`}
      entry={{ fullName, definition }}
      value={settingValue(definition, storedValue(fullName, definition, userValues, project))}
      findText={findText}
      choiceWords={(choice) =>
        fullName === 'app.language'
          ? (languages[choice] ?? choice)
          : findText(nearbyTextKey(definition, choice))
      }
      change={(value) => void userSettings.change(fullName, value)}
    />
  ));
}

// The Project section has actions instead of settings, so it has no Reset button.
function ProjectPage({ title, actions }: { title: string; actions: ReactNode }): ReactNode {
  return (
    <section className="rbs-settings-page">
      <div className="rbs-settings-page-header">
        <h3>{title}</h3>
      </div>
      {actions}
    </section>
  );
}

type SettingsPageProps = SettingsScreenProps & { chosen: string; search: string };

/** The right side of the settings screen: the chosen section's rows, or while searching, matching rows from every section. */
export function SettingsPage(props: SettingsPageProps): ReactNode {
  const { sections, userSettings, findText, chosen, search } = props;
  const [resetCount, setResetCount] = useState(0);
  const section = sections.find((candidate) => candidate.name === chosen);
  const isSearching = search.trim() !== '';
  const allEntries = sections.flatMap((candidate) => candidate.entries);
  const entries = isSearching
    ? allEntries.filter((entry) => matchesSearch(entry, search, findText))
    : (section?.entries ?? []);

  function resetSection(): void {
    for (const { fullName, definition } of section?.entries ?? []) {
      if (definition.scope === 'user') void userSettings.change(fullName, definition.default);
    }
    // The rows start again, so boxes being typed in show the defaults too.
    setResetCount(resetCount + 1);
  }

  const title = isSearching || section === undefined ? 'window.settings.search' : section.title;
  if (!isSearching && chosen === PROJECT_SECTION) {
    return <ProjectPage title={findText(title)} actions={props.projectActions} />;
  }
  return (
    <section className="rbs-settings-page">
      <div className="rbs-settings-page-header">
        <h3>{findText(title)}</h3>
        {!isSearching && (
          <button type="button" onClick={resetSection}>
            {findText('window.settings.reset')}
          </button>
        )}
      </div>
      {entries.length === 0 && (
        <EmptyState icon="settings" words={findText('window.settings.noMatches')} />
      )}
      <SettingRows {...props} entries={entries} resetCount={resetCount} />
    </section>
  );
}
