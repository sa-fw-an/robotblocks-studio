import './editor.css';
// The tree's defaults come first, so the search file's touch sizes win on a phone.
import './palette-tree.css';
import './palette-search.css';
import './palette-blocks.css';
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Icon, IconButton, useEnterKeys } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { PaletteGroup } from '../palette-list';
import { BlocksLinkContext } from '../window/rail/blocks-link';
import type { UserSettings } from '../window/user-settings';
import type { BlockEditor } from './block-editor';
import { readNumberedMyBlocks } from './my-blocks';
import type { NumberedMyBlock } from './my-blocks';
import { addToView } from './palette-blocks';
import { searchPalettes, SearchTree, topResult } from './palette-search';
import type { SearchFound } from './palette-search';
import { everyOpeningRow, groupKey, isPaletteKey, paletteKey, PaletteTree } from './palette-tree';
import { useLivePalettes } from './project-templates';
import type { ToggleRow } from './tree-keys';

// Which rows of the palette tree are open is kept per user, not in the project.
const OPEN_ROWS_SETTING = 'app.paletteTree';

type SearchBoxProps = {
  editor: BlockEditor;
  query: string;
  setQuery: (query: string) => void;
  onEnter: () => void;
};

// A real text box, so screen readers and the keyboard reach it; Enter adds the top result.
// The clear button empties it and puts focus back in it, ready for new words.
function SearchBox({ editor, query, setQuery, onEnter }: SearchBoxProps) {
  const input = useRef<HTMLInputElement>(null);
  const enterKeys = useEnterKeys(onEnter);
  const words = editor.findText('editor.search');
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
        {...enterKeys}
      />
      {query !== '' && (
        <button
          type="button"
          className="rbs-search-clear"
          aria-label={editor.findText('editor.clearSearch')}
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
  const myBlocks = readNumberedMyBlocks(values);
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

// Tells the rail which palettes show, and shows the palette the rail asks for: its plugin and itself open,
// scrolled to the top, with any search cleared so the whole tree is back.
function useRailLink(
  editor: BlockEditor,
  toggle: ToggleRow,
  setQuery: (query: string) => void,
): void {
  const link = useContext(BlocksLinkContext);
  const showPalettes = link?.showPalettes;
  const jump = link?.jump;
  useEffect(() => {
    if (link !== undefined) editor.elements.openPalettes = link.openPalettes;
  }, [link, editor]);
  useEffect(() => {
    showPalettes?.(editor.palettes);
  }, [showPalettes, editor]);
  useEffect(() => {
    if (jump === undefined) return;
    const group = editor.palettes.find((each) =>
      each.palettes.some((palette) => palette.fullName === jump.palette),
    );
    const palette = group?.palettes.find((each) => each.fullName === jump.palette);
    if (group === undefined || palette === undefined) return;
    setQuery('');
    toggle(groupKey(group), true);
    toggle(paletteKey(palette), true);
  }, [jump]);
}

// The words in the search box, which the rail clears when it asks for a palette, and what they find.
function useSearch(editor: BlockEditor, toggle: ToggleRow, myBlocks: readonly NumberedMyBlock[]) {
  const [query, setQuery] = useState('');
  useRailLink(editor, toggle, setQuery);
  const palettes = useLivePalettes(editor);
  const found = query.trim() === '' ? undefined : searchPalettes(editor, palettes, query, myBlocks);
  return { query, setQuery, palettes, found };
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
        label={editor.findText(isAllOpen ? 'editor.closeAllPalettes' : 'editor.openAllPalettes')}
        onClick={() => {
          toggleAll(!isAllOpen);
        }}
      />
    </div>
  );
}

function addTopResult(editor: BlockEditor, found: SearchFound | undefined): void {
  const makeMoving = found === undefined ? undefined : topResult(editor, found);
  if (makeMoving !== undefined) addToView(editor, makeMoving);
}

type PaletteBarProps = { editor: BlockEditor; userSettings: UserSettings };

/** The palette bar: search, then the palettes as a tree of plugins, palettes and blocks. Mount it in `palette.bar`. */
export function PaletteBar({ editor, userSettings }: PaletteBarProps) {
  const { openKeys, toggle, toggleAll, isAllOpen, myBlocks } = useOpenRows(editor, userSettings);
  const { query, setQuery, palettes, found } = useSearch(editor, toggle, myBlocks);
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
          editor={editor}
          query={query}
          setQuery={setQuery}
          onEnter={() => {
            addTopResult(editor, found);
          }}
        />
        {found === undefined && (
          <TreeTools editor={editor} isAllOpen={isAllOpen} toggleAll={toggleAll} />
        )}
      </div>
      {found !== undefined ? (
        <SearchTree editor={editor} query={query} found={found} />
      ) : (
        <PaletteTree
          editor={editor}
          groups={palettes}
          label={editor.findText('editor.palettes')}
          openKeys={openKeys}
          toggle={toggle}
          myBlocks={myBlocks}
        />
      )}
    </nav>
  );
}
