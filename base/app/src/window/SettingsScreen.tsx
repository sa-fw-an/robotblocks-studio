import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { FindText } from '../find-text';
import { Icon } from './icons';
import { SettingsPage } from './SettingsPage';
import type { SettingsScreenProps } from './SettingsPage';
import type { SettingSection } from './setting-sections';

const SECTION_GROUPS: SettingSection['group'][] = ['app', 'plugins'];

type SectionListProps = {
  sections: SettingSection[];
  chosen: string;
  choose: (name: string) => void;
  findText: FindText;
};

function SectionList({ sections, chosen, choose, findText }: SectionListProps): ReactNode {
  return SECTION_GROUPS.map((group) => (
    <div key={group} className="rbs-settings-group">
      <h3>{findText(`window.settings.sectionGroups.${group}`)}</h3>
      {sections
        .filter((section) => section.group === group)
        .map((section) => (
          <button
            key={section.name}
            type="button"
            aria-current={section.name === chosen}
            onClick={() => {
              choose(section.name);
            }}
          >
            {findText(section.title)}
          </button>
        ))}
    </div>
  ));
}

type SearchBoxProps = { search: string; setSearch: (search: string) => void; findText: FindText };

// The search box takes focus when the screen opens.
function SearchBox({ search, setSearch, findText }: SearchBoxProps): ReactNode {
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    searchRef.current?.focus();
  }, []);
  return (
    <input
      ref={searchRef}
      type="search"
      aria-label={findText('window.settings.search')}
      placeholder={findText('window.settings.search')}
      value={search}
      onChange={(event) => {
        setSearch(event.target.value);
      }}
    />
  );
}

type SettingsHeaderProps = { titleId: string; findText: FindText; close: () => void };

function SettingsHeader({ titleId, findText, close }: SettingsHeaderProps): ReactNode {
  return (
    <div className="rbs-settings-header">
      <h2 id={titleId}>{findText('window.settings.title')}</h2>
      <button
        type="button"
        className="rbs-icon-button"
        aria-label={findText('window.settings.close')}
        onClick={close}
      >
        <Icon name="close" />
      </button>
    </div>
  );
}

// Brings focus back to what opened the screen when it closes (09 §13.1).
function useFocusReturn(): void {
  // Read while drawing, before the search box takes focus in its effect.
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      if (opener instanceof HTMLElement) opener.focus();
    },
    [opener],
  );
}

/** The settings screen: the App's sections and one per plugin, with a search box; changes apply at once (09 §12). */
export function SettingsScreen(props: SettingsScreenProps): ReactNode {
  const { sections, findText, close } = props;
  const titleId = useId();
  const [chosen, setChosen] = useState(sections[0]?.name ?? '');
  const [search, setSearch] = useState('');
  useFocusReturn();

  // Not modal, so the toolbar's Stop still works while it is open (09 §5).
  function closeOnEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    close();
  }

  return (
    <div className="rbs-settings" role="dialog" aria-labelledby={titleId} onKeyDown={closeOnEscape}>
      <SettingsHeader titleId={titleId} findText={findText} close={close} />
      <div className="rbs-settings-body">
        <nav className="rbs-settings-sections">
          <SearchBox search={search} setSearch={setSearch} findText={findText} />
          <SectionList sections={sections} chosen={chosen} choose={setChosen} findText={findText} />
        </nav>
        <SettingsPage {...props} chosen={chosen} search={search} />
      </div>
    </div>
  );
}
