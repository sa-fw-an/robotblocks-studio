import './editor.css';
import './palette-tree.css';
import { useState, useSyncExternalStore } from 'react';
import type { PlainValue } from '@rbs/plugin-api';
import type { PaletteGroup } from '../palette-list';
import type { UserSettings } from '../window/user-settings';
import type { BlockEditor } from './block-editor';
import { groupKey, paletteKey, PaletteTree, SearchResults } from './palette-tree';

// Which rows of the palette tree are open is kept per user, not in the project (09 §12).
const OPEN_ROWS_SETTING = 'app.paletteTree';

// Search matches the label in the current language and the full name, like `logic.repeat` (08 §5).
function searchBlocks(editor: BlockEditor, query: string): string[] {
  const words = query.trim().toLowerCase();
  const all = editor.palettes.flatMap((group) =>
    group.palettes.flatMap((palette) => palette.blocks),
  );
  const unique = [...new Set(all)];
  return unique.filter((fullName) => {
    const label = editor.findLook(fullName)?.text.label ?? '';
    return label.toLowerCase().includes(words) || fullName.toLowerCase().includes(words);
  });
}

// The search box is a real text box, so screen readers and the keyboard reach it (08 §5).
function SearchBox(props: { words: string; query: string; setQuery: (query: string) => void }) {
  return (
    <input
      type="search"
      className="rbs-search"
      aria-label={props.words}
      placeholder={props.words}
      value={props.query}
      onChange={(event) => {
        props.setQuery(event.target.value);
      }}
    />
  );
}

// At first every plugin is open, and so is the first palette, so blocks show straight away.
function startingRows(groups: PaletteGroup[]): string[] {
  const firstPalette = groups[0]?.palettes[0];
  const palettes = firstPalette === undefined ? [] : [paletteKey(firstPalette)];
  return [...groups.map(groupKey), ...palettes];
}

// Stored data may be old or broken, so anything but a list of names starts fresh.
function readOpenRows(stored: PlainValue | undefined, groups: PaletteGroup[]): string[] {
  if (!Array.isArray(stored)) return startingRows(groups);
  return stored.filter((row) => typeof row === 'string');
}

function useOpenRows(editor: BlockEditor, userSettings: UserSettings) {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const openKeys = readOpenRows(values[OPEN_ROWS_SETTING], editor.palettes);
  function toggle(key: string, isOpen: boolean): void {
    const others = openKeys.filter((open) => open !== key);
    void userSettings.change(OPEN_ROWS_SETTING, isOpen ? [...others, key] : others);
  }
  return { openKeys, toggle };
}

type PaletteBarProps = { editor: BlockEditor; userSettings: UserSettings };

/** The palette bar: search, then the palettes as a tree of plugins, palettes and blocks. Mount it in `palette.bar` (09 §3.3). */
export function PaletteBar({ editor, userSettings }: PaletteBarProps) {
  const [query, setQuery] = useState('');
  const { openKeys, toggle } = useOpenRows(editor, userSettings);
  const isSearching = query.trim() !== '';
  return (
    <nav
      ref={(element) => {
        editor.elements.palette = element;
      }}
      className="rbs-palettes"
      aria-label={editor.findText('editor.palettes')}
    >
      <SearchBox words={editor.findText('editor.search')} query={query} setQuery={setQuery} />
      {isSearching ? (
        <SearchResults editor={editor} blocks={searchBlocks(editor, query)} />
      ) : (
        <PaletteTree editor={editor} openKeys={openKeys} toggle={toggle} />
      )}
    </nav>
  );
}
