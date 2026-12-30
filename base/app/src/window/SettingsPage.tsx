import { useState } from 'react';
import type { ReactNode } from 'react';
import type { DropdownOption } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import type { AppWindowProps } from './app-window-props';
import { InstallRow } from './InstallRow';
import { GENERAL_SECTION, PLUGINS_SECTION } from './setting-sections';
import type { SettingSection } from './setting-sections';
import { resetSettingsStep } from './setting-steps';
import { SettingRows } from './SettingRows';
import { SearchPage } from './SettingsSearch';
import type { UserSettings } from './user-settings';

/** What the settings screen needs: its sections, where values are kept, and the language names. */
export type SettingsScreenProps = {
  sections: SettingSection[];
  userSettings: UserSettings;
  project: ProjectSource;
  // Each language the base has words for, by code, with its name in that language.
  languages: Readonly<Record<string, string>>;
  findText: FindText;
  close: () => void;
  // General offers Install app while the browser offers to install.
  installOffer: AppWindowProps['installOffer'];
  // The Plugins section's page: What you make and every plugin's switch, with links to the plugins' sections.
  pluginsPage: AppWindowProps['pluginsPage'];
  pluginSwitches: AppWindowProps['pluginSwitches'];
  hiddenPlugins: AppWindowProps['hiddenPlugins'];
  // The values a text setting offers in a dropdown, by the setting's full name, when its plugin gives them.
  valueOptions: (fullName: string) => readonly DropdownOption[] | undefined;
};

type SettingsPageProps = SettingsScreenProps & {
  chosen: string;
  search: string;
  // Opens a section; the Plugins section can open at one plugin's switch.
  openSection: (name: string, plugin?: string) => void;
};

// The chosen section's rows; General adds Install app. Reset forgets the user's own values, so the preset's or the
// default show again, and clears the project's in one edit step, so undo brings them back.
function RowsPage(props: SettingsPageProps & { section: SettingSection | undefined }): ReactNode {
  const { section, userSettings, findText } = props;
  const [resetCount, setResetCount] = useState(0);
  const entries = section?.entries ?? [];
  function resetSection(): void {
    for (const { fullName, definition } of entries) {
      if (definition.scope === 'user') void userSettings.change(fullName, null);
    }
    const step = resetSettingsStep(entries, props.project.read());
    if (step !== undefined) props.project.apply(step);
    // The rows start again, so boxes being typed in show the defaults too.
    setResetCount(resetCount + 1);
  }
  return (
    <section className="rbs-settings-page">
      <div className="rbs-settings-page-header">
        <h3>{findText(section?.title ?? '')}</h3>
        <button type="button" onClick={resetSection}>
          {findText('window.settings.reset')}
        </button>
      </div>
      <SettingRows {...props} entries={entries} resetCount={resetCount} />
      {section?.name === GENERAL_SECTION && <InstallRow {...props} />}
    </section>
  );
}

/** The right side of the settings screen: the chosen section's page, or while searching, matching rows from every section. */
export function SettingsPage(props: SettingsPageProps): ReactNode {
  const { findText, chosen } = props;
  const section = props.sections.find((candidate) => candidate.name === chosen);
  if (props.search.trim() !== '') return <SearchPage {...props} />;
  if (chosen === PLUGINS_SECTION) {
    const pluginSections = props.sections.filter((candidate) => candidate.group === 'plugins');
    const links = {
      sectionNames: pluginSections.map((candidate) => candidate.name),
      openSection: props.openSection,
      closeSettings: props.close,
    };
    // The Plugins section holds no plain settings, so it has no Reset button.
    return (
      <section className="rbs-settings-page">
        <div className="rbs-settings-page-header">
          <h3>{findText('window.settings.sections.plugins')}</h3>
        </div>
        {props.pluginsPage(links)}
      </section>
    );
  }
  // A new page for each section, so it opens at its top and comes in with its own motion.
  return <RowsPage key={chosen} {...props} section={section} />;
}
