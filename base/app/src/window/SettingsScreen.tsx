import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { FindText } from '../find-text';
import { useFocusReturn } from '@rbs/plugin-api';
import { Icon } from '@rbs/plugin-api';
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
            <Icon name={section.icon} />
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

/** The settings screen: the App's sections and one per plugin, with a search box; changes apply at once (09 §12). */
export function SettingsScreen(props: SettingsScreenProps): ReactNode {
  const { sections, findText, close } = props;
  const titleId = useId();
  const [chosen, setChosen] = useState(sections[0]?.name ?? '');
  const [search, setSearch] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);
  const sectionsRef = useRef<HTMLElement>(null);
  useFocusReturn();

  // On a phone the sections sit above the page and scroll with it, so a picked section brings its page to the top,
  // once the new page is drawn and can scroll that far. Elsewhere the body doesn't scroll, so this does nothing.
  function choose(name: string): void {
    setChosen(name);
    requestAnimationFrame(() => {
      bodyRef.current?.scrollTo({ top: sectionsRef.current?.offsetHeight ?? 0 });
    });
  }

  // Not modal, so the toolbar's Stop still works while it is open (09 §5).
  function closeOnEscape(event: KeyboardEvent): void {
    // A dialog over Settings, like My Projects, takes its own Escape first.
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    close();
  }

  return (
    <div className="rbs-settings" role="dialog" aria-labelledby={titleId} onKeyDown={closeOnEscape}>
      <SettingsHeader titleId={titleId} findText={findText} close={close} />
      <div ref={bodyRef} className="rbs-settings-body">
        <nav ref={sectionsRef} className="rbs-settings-sections">
          <SearchBox search={search} setSearch={setSearch} findText={findText} />
          <SectionList sections={sections} chosen={chosen} choose={choose} findText={findText} />
        </nav>
        <SettingsPage {...props} chosen={chosen} search={search} />
      </div>
    </div>
  );
}
