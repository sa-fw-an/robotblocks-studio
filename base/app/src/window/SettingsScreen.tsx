import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import type { FindText } from '../find-text';
import { Dropdown, Icon, useFocusReturn } from '@rbs/plugin-api';
import { SettingsPage } from './SettingsPage';
import type { SettingsScreenProps } from './SettingsPage';
import type { SettingSection } from './setting-sections';
import type { SettingsPlace } from './settings-door';

type SectionListProps = {
  sections: SettingSection[];
  chosen: string;
  choose: (name: string) => void;
  findText: FindText;
};

type SectionButtonProps = Omit<SectionListProps, 'sections'> & { section: SettingSection };

// The open section has a soft accent fill.
function SectionButton({ section, chosen, choose, findText }: SectionButtonProps): ReactNode {
  return (
    <button
      type="button"
      aria-current={section.name === chosen}
      onClick={() => {
        choose(section.name);
      }}
    >
      <Icon name={section.icon} />
      {findText(section.title)}
    </button>
  );
}

// The App's sections, then each plugin's own settings set in under Plugins.
function SectionList(props: SectionListProps): ReactNode {
  const appSections = props.sections.filter((section) => section.group === 'app');
  const pluginSections = props.sections.filter((section) => section.group === 'plugins');
  return (
    <div className="rbs-settings-group">
      {appSections.map((section) => (
        <SectionButton key={section.name} {...props} section={section} />
      ))}
      {pluginSections.length > 0 && (
        <div className="rbs-settings-subsections">
          {pluginSections.map((section) => (
            <SectionButton key={section.name} {...props} section={section} />
          ))}
        </div>
      )}
    </div>
  );
}

// A phone held upright has no room for the whole list over every page, so the sections are one dropdown there (phone.css).
function SectionPicker({ sections, chosen, choose, findText }: SectionListProps): ReactNode {
  const options = sections.map((section) => ({
    value: section.name,
    label: findText(section.title),
    group: section.group === 'plugins' ? findText('window.settings.sections.plugins') : undefined,
  }));
  return (
    <div className="rbs-settings-picker">
      <Dropdown
        label={findText('window.settings.title')}
        options={options}
        value={chosen}
        onChange={choose}
      />
    </div>
  );
}

type SearchBoxProps = { search: string; setSearch: (search: string) => void; findText: FindText };

// The search box takes focus when the screen opens. Escape empties it first, then a second Escape closes Settings.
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
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || search === '') return;
        event.preventDefault();
        setSearch('');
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

// The chosen section and the search. Picking a section ends a search, so its whole page shows.
function useSectionChoice(firstSection: string) {
  const [chosen, setChosen] = useState(firstSection);
  const [search, setSearch] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);
  const sectionsRef = useRef<HTMLElement>(null);
  // A phone scrolls the search and the sections with the page, so a picked section goes back to the top.
  function choose(name: string): void {
    setChosen(name);
    setSearch('');
    requestAnimationFrame(() => {
      bodyRef.current?.scrollTo({ top: 0 });
      // A button that opened it from the page, like a search result's section name, has gone, so focus goes to the section.
      sectionsRef.current
        ?.querySelector<HTMLElement>('[aria-current="true"]')
        ?.focus({ preventScroll: true });
    });
  }
  return { chosen, search, setSearch, choose, bodyRef, sectionsRef };
}

// A button that greys out while focused, like Turn all on, drops the focus to the page. Escape still closes Settings then.
function useEscapeWhenFocusIsLost(close: () => void) {
  useEffect(() => {
    function closeIfLost(event: globalThis.KeyboardEvent): void {
      if (event.key !== 'Escape' || document.activeElement !== document.body) return;
      event.preventDefault();
      close();
    }
    document.addEventListener('keydown', closeIfLost);
    return () => {
      document.removeEventListener('keydown', closeIfLost);
    };
  }, [close]);
}

// Opened at a group of plugins, the Plugins page scrolls it into view once it is drawn.
function useGroupInView(bodyRef: RefObject<HTMLDivElement | null>, group: string | undefined) {
  useEffect(() => {
    if (group === undefined) return;
    bodyRef.current
      ?.querySelector(`[data-plugin-group="${group}"]`)
      ?.scrollIntoView({ block: 'start' });
  }, [bodyRef, group]);
}

/** The settings screen: the App's sections and one per plugin, with a search box; changes apply at once. */
export function SettingsScreen(props: SettingsScreenProps & { place: SettingsPlace }): ReactNode {
  const { sections, findText, close, place } = props;
  const titleId = useId();
  const { chosen, search, setSearch, choose, bodyRef, sectionsRef } = useSectionChoice(
    place.section,
  );
  useFocusReturn();
  useGroupInView(bodyRef, place.group);
  useEscapeWhenFocusIsLost(close);

  // Not modal, so the toolbar's Stop still works while it is open.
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
          <SectionList
            sections={sections}
            chosen={search.trim() === '' ? chosen : ''}
            choose={choose}
            findText={findText}
          />
        </nav>
        <SectionPicker sections={sections} chosen={chosen} choose={choose} findText={findText} />
        <SettingsPage {...props} chosen={chosen} search={search} openSection={choose} />
      </div>
    </div>
  );
}
