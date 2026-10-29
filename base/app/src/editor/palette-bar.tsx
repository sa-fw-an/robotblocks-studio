import './editor.css';
import './palette-tree.css';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { PlainValue } from '@rbs/plugin-api';
import { templateTextKey } from '../palette-list';
import type { PaletteEntry, PaletteGroup } from '../palette-list';
import type { UserSettings } from '../window/user-settings';
import type { BlockEditor } from './block-editor';
import { MY_BLOCKS_KEY } from './my-block-rows';
import { readMyBlocks } from './my-blocks';
import type { MyBlock } from './my-blocks';
import { groupKey, isPaletteKey, paletteKey, PaletteTree, SearchResults } from './palette-tree';

// Which rows of the palette tree are open is kept per user, not in the project (09 §12).
const OPEN_ROWS_SETTING = 'app.paletteTree';

// A block by its label; a template by its own words and its top block's label (04 §11.2).
function entryWords(editor: BlockEditor, entry: PaletteEntry): string[] {
  if (entry.kind === 'block') return [editor.findLook(entry.fullName)?.text.label ?? ''];
  const topBlock = editor.registry.templates.get(entry.fullName)?.block.name ?? '';
  return [
    editor.findText(templateTextKey(entry.fullName)),
    editor.findLook(topBlock)?.text.label ?? '',
  ];
}

// Search matches the words in the current language and the full name, like `logic.repeat` (08 §5).
// Each block and template sits in one palette only, so no entry comes twice.
function searchEntries(editor: BlockEditor, query: string): PaletteEntry[] {
  const words = query.trim().toLowerCase();
  const all = editor.palettes.flatMap((group) =>
    group.palettes.flatMap((palette) => palette.entries),
  );
  return all.filter((entry) =>
    [...entryWords(editor, entry), entry.fullName].some((text) =>
      text.toLowerCase().includes(words),
    ),
  );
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

// Every row that opens: each plugin, each palette, and My Blocks once there is one.
function everyOpeningRow(groups: PaletteGroup[], myBlocks: readonly MyBlock[]): string[] {
  const rows = groups.flatMap((group) => [groupKey(group), ...group.palettes.map(paletteKey)]);
  return myBlocks.length === 0 ? rows : [...rows, MY_BLOCKS_KEY];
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
  return { openKeys, toggle, toggleAll, myBlocks };
}

type TreeToolsProps = { editor: BlockEditor; toggleAll: (isOpen: boolean) => void };

// Two quiet buttons over the tree: open every row, or close every row.
function TreeTools({ editor, toggleAll }: TreeToolsProps) {
  return (
    <div className="rbs-tree-tools">
      <button
        type="button"
        className="rbs-tree-tool"
        onClick={() => {
          toggleAll(true);
        }}
      >
        {editor.findText('editor.expandAll')}
      </button>
      <button
        type="button"
        className="rbs-tree-tool"
        onClick={() => {
          toggleAll(false);
        }}
      >
        {editor.findText('editor.collapseAll')}
      </button>
    </div>
  );
}

type PaletteBarProps = { editor: BlockEditor; userSettings: UserSettings };

/** The palette bar: search, then the palettes as a tree of plugins, palettes and blocks. Mount it in `palette.bar` (09 §3.3). */
export function PaletteBar({ editor, userSettings }: PaletteBarProps) {
  const [query, setQuery] = useState('');
  const { openKeys, toggle, toggleAll, myBlocks } = useOpenRows(editor, userSettings);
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
        <SearchResults editor={editor} entries={searchEntries(editor, query)} />
      ) : (
        <>
          <TreeTools editor={editor} toggleAll={toggleAll} />
          <PaletteTree editor={editor} openKeys={openKeys} toggle={toggle} myBlocks={myBlocks} />
        </>
      )}
    </nav>
  );
}
