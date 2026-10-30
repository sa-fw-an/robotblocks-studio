import './editor.css';
import './palette-tree.css';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Icon, IconButton } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { PaletteGroup } from '../palette-list';
import type { UserSettings } from '../window/user-settings';
import type { BlockEditor } from './block-editor';
import { readMyBlocks } from './my-blocks';
import { SearchTree } from './palette-search';
import { everyOpeningRow, groupKey, isPaletteKey, paletteKey, PaletteTree } from './palette-tree';

// Which rows of the palette tree are open is kept per user, not in the project (09 §12).
const OPEN_ROWS_SETTING = 'app.paletteTree';

type SearchBoxProps = {
  words: string;
  clearWords: string;
  query: string;
  setQuery: (query: string) => void;
};

// The search box is a real text box, so screen readers and the keyboard reach it (08 §5).
// The clear button empties it and puts focus back in it, ready for new words.
function SearchBox({ words, clearWords, query, setQuery }: SearchBoxProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="rbs-search-field">
      <Icon name="search" />
      <input
        ref={input}
        type="search"
        className="rbs-search"
        aria-label={words}
        placeholder={words}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
      />
      {query !== '' && (
        <button
          type="button"
          className="rbs-search-clear"
          aria-label={clearWords}
          onClick={() => {
            setQuery('');
            input.current?.focus();
          }}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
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

// A palette just opened scrolls to the top of the bar, so its blocks show at once, not below the fold.
function useShowOpenedPalette(editor: BlockEditor) {
  // A new object each time, so opening the same palette again scrolls again.
  const [opened, setOpened] = useState<{ key: string } | undefined>(undefined);
  useEffect(() => {
    if (opened === undefined) return;
    const row = editor.elements.palette?.querySelector(`[data-key="${opened.key}"]`);
    row?.scrollIntoView({ block: 'start' });
  }, [editor, opened]);
  return (key: string) => {
    setOpened({ key });
  };
}

function useOpenRows(editor: BlockEditor, userSettings: UserSettings) {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const openKeys = readOpenRows(values[OPEN_ROWS_SETTING], editor.palettes);
  const myBlocks = readMyBlocks(values);
  const showOpenedPalette = useShowOpenedPalette(editor);
  function toggle(key: string, isOpen: boolean): void {
    // Read fresh, so rows opened one after another in one key press (`*`) all stay open.
    const stored = readOpenRows(userSettings.read()[OPEN_ROWS_SETTING], editor.palettes);
    const others = stored.filter((open) => open !== key);
    void userSettings.change(OPEN_ROWS_SETTING, isOpen ? [...others, key] : others);
    if (isOpen && isPaletteKey(key)) showOpenedPalette(key);
  }
  function toggleAll(isOpen: boolean): void {
    const rows = isOpen ? everyOpeningRow(editor.palettes, myBlocks) : [];
    void userSettings.change(OPEN_ROWS_SETTING, rows);
  }
  const isAllOpen = everyOpeningRow(editor.palettes, myBlocks).every((key) =>
    openKeys.includes(key),
  );
  return { openKeys, toggle, toggleAll, isAllOpen, myBlocks };
}

type TreeToolsProps = {
  editor: BlockEditor;
  isAllOpen: boolean;
  toggleAll: (isOpen: boolean) => void;
};

// One small icon button beside the search box: it closes every row once all are open, else opens them all.
function TreeTools({ editor, isAllOpen, toggleAll }: TreeToolsProps) {
  return (
    <div className="rbs-tree-tools">
      <IconButton
        icon={isAllOpen ? 'collapseAll' : 'expandAll'}
        label={editor.findText(isAllOpen ? 'editor.collapseAll' : 'editor.expandAll')}
        onClick={() => {
          toggleAll(!isAllOpen);
        }}
      />
    </div>
  );
}

type PaletteBarProps = { editor: BlockEditor; userSettings: UserSettings };

/** The palette bar: search, then the palettes as a tree of plugins, palettes and blocks. Mount it in `palette.bar` (09 §3.3). */
export function PaletteBar({ editor, userSettings }: PaletteBarProps) {
  const [query, setQuery] = useState('');
  const { openKeys, toggle, toggleAll, isAllOpen, myBlocks } = useOpenRows(editor, userSettings);
  const isSearching = query.trim() !== '';
  return (
    <nav
      ref={(element) => {
        editor.elements.palette = element;
      }}
      className="rbs-palettes"
      aria-label={editor.findText('editor.palettes')}
    >
      <div className="rbs-search-row">
        <SearchBox
          words={editor.findText('editor.search')}
          clearWords={editor.findText('editor.clearSearch')}
          query={query}
          setQuery={setQuery}
        />
        {!isSearching && <TreeTools editor={editor} isAllOpen={isAllOpen} toggleAll={toggleAll} />}
      </div>
      {isSearching ? (
        <SearchTree editor={editor} query={query} />
      ) : (
        <PaletteTree
          editor={editor}
          groups={editor.palettes}
          label={editor.findText('editor.palettes')}
          openKeys={openKeys}
          toggle={toggle}
          myBlocks={myBlocks}
        />
      )}
    </nav>
  );
}
