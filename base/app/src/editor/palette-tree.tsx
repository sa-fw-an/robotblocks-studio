import type { ReactNode } from 'react';
import type { PaletteEntry, PaletteGroup, PaletteLook } from '../palette-list';
import { blockColorVariables } from '../themes/theme';
import { Icon, isIconName } from '../window/icons';
import type { BlockEditor } from './block-editor';
import { MY_BLOCKS_KEY, myBlockKey, MyBlockRow } from './my-block-rows';
import type { MyBlock } from './my-blocks';
import { PaletteBlock } from './palette-blocks';
import type { PaletteRowPlace } from './palette-blocks';
import { PaletteTemplate } from './palette-templates';
import { pressTreeKey, useRovingRow } from './tree-keys';
import type { ToggleRow } from './tree-keys';

/** The tree row name for a plugin's group of palettes. */
export function groupKey(group: PaletteGroup): string {
  return `plugin:${group.plugin}`;
}

/** The tree row name for a palette. Its blocks are named inside it, since a block can sit in two palettes. */
export function paletteKey(palette: PaletteLook): string {
  return `palette:${palette.fullName}`;
}

/** True for a palette's tree row name, not a plugin's or a block's. */
export function isPaletteKey(key: string): boolean {
  return key.startsWith('palette:');
}

// Like `block:rhythm/music.rest` or `template:rhythm/music.note`.
function entryKey(palette: PaletteLook, entry: PaletteEntry): string {
  return `${entry.kind}:${palette.fullName}/${entry.fullName}`;
}

type EntryRowProps = PaletteRowPlace & { entry: PaletteEntry };

// A block row or a template row: both add with a tap, a drag or Enter (04 §11.2, 08 §5).
function EntryRow({ entry, ...props }: EntryRowProps) {
  if (entry.kind === 'template') return <PaletteTemplate {...props} fullName={entry.fullName} />;
  return <PaletteBlock {...props} fullName={entry.fullName} />;
}

// My Blocks come last, under their own heading, once there is one (08 §5, §9).
function listMyBlockKeys(myBlocks: readonly MyBlock[], openKeys: string[]): string[] {
  if (myBlocks.length === 0) return [];
  if (!openKeys.includes(MY_BLOCKS_KEY)) return [MY_BLOCKS_KEY];
  return [MY_BLOCKS_KEY, ...myBlocks.map((_myBlock, index) => myBlockKey(index))];
}

// Every row the tree draws now, in reading order: rows inside a closed row are not drawn.
function listShownKeys(groups: PaletteGroup[], openKeys: string[]): string[] {
  return groups.flatMap((group) => {
    if (!openKeys.includes(groupKey(group))) return [groupKey(group)];
    const inside = group.palettes.flatMap((palette) => {
      if (!openKeys.includes(paletteKey(palette))) return [paletteKey(palette)];
      return [paletteKey(palette), ...palette.entries.map((entry) => entryKey(palette, entry))];
    });
    return [groupKey(group), ...inside];
  });
}

type RowProps = {
  rowKey: string;
  level: number;
  words: string;
  isOpen: boolean;
  tabKey: string | undefined;
  toggle: ToggleRow;
  swatch?: ReactNode;
};

// A row that opens and closes: a tap on it, or the arrow keys (WAI-ARIA tree pattern).
// The rows are one flat list; each says its depth with aria-level, so its name is only its own words.
function OpeningRow({ rowKey, level, words, isOpen, tabKey, toggle, swatch }: RowProps) {
  return (
    <li
      role="treeitem"
      aria-level={level}
      aria-expanded={isOpen}
      data-key={rowKey}
      className="rbs-tree-row"
      tabIndex={rowKey === tabKey ? 0 : -1}
      onClick={() => {
        toggle(rowKey, !isOpen);
      }}
    >
      <span className="rbs-tree-arrow" aria-hidden="true" />
      {swatch}
      {words}
    </li>
  );
}

// A small tile in the palette's block colour, with the palette's icon drawn in the block words' colour,
// so a row is easy to find (08 §5).
function Swatch({ palette }: { palette: PaletteLook }) {
  const colors = blockColorVariables(palette.colorName);
  const style = { background: `var(${colors.fill})`, borderColor: `var(${colors.stroke})` };
  return (
    <span className="rbs-tree-swatch" aria-hidden="true" style={style}>
      {isIconName(palette.icon) && <Icon name={palette.icon} />}
    </span>
  );
}

type PaletteTreeProps = {
  editor: BlockEditor;
  openKeys: string[];
  toggle: ToggleRow;
  myBlocks: readonly MyBlock[];
};

type RowsParts = PaletteTreeProps & { tabKey: string | undefined };

// A palette's row, then its blocks when it is open.
function paletteRows({ editor, openKeys, toggle, tabKey }: RowsParts, palette: PaletteLook) {
  const isOpen = openKeys.includes(paletteKey(palette));
  const row = (
    <OpeningRow
      key={paletteKey(palette)}
      rowKey={paletteKey(palette)}
      level={2}
      words={palette.title}
      isOpen={isOpen}
      tabKey={tabKey}
      toggle={toggle}
      swatch={<Swatch palette={palette} />}
    />
  );
  if (!isOpen) return [row];
  const entries = palette.entries.map((entry) => (
    <EntryRow
      key={entryKey(palette, entry)}
      editor={editor}
      entry={entry}
      rowKey={entryKey(palette, entry)}
      level={3}
      isTabStop={entryKey(palette, entry) === tabKey}
    />
  ));
  return [row, ...entries];
}

// A plugin's row, then its palettes' rows when it is open.
function groupRows(parts: RowsParts, group: PaletteGroup) {
  const isOpen = parts.openKeys.includes(groupKey(group));
  const row = (
    <OpeningRow
      key={groupKey(group)}
      rowKey={groupKey(group)}
      level={1}
      words={group.title}
      isOpen={isOpen}
      tabKey={parts.tabKey}
      toggle={parts.toggle}
    />
  );
  if (!isOpen) return [row];
  return [row, ...group.palettes.flatMap((palette) => paletteRows(parts, palette))];
}

// The My Blocks heading, then the saved stacks when it is open.
function myBlockRows(parts: RowsParts) {
  const { editor, myBlocks, openKeys, tabKey } = parts;
  if (myBlocks.length === 0) return [];
  const isOpen = openKeys.includes(MY_BLOCKS_KEY);
  const row = (
    <OpeningRow
      key={MY_BLOCKS_KEY}
      rowKey={MY_BLOCKS_KEY}
      level={1}
      words={editor.findText('editor.myBlocks.title')}
      isOpen={isOpen}
      tabKey={tabKey}
      toggle={parts.toggle}
    />
  );
  if (!isOpen) return [row];
  const blocks = myBlocks.map((myBlock, index) => (
    <MyBlockRow
      key={myBlockKey(index)}
      editor={editor}
      myBlock={myBlock}
      index={index}
      isTabStop={myBlockKey(index) === tabKey}
    />
  ));
  return [row, ...blocks];
}

/** The palettes as a tree: each plugin opens to its palettes, each palette opens to its blocks; My Blocks last (08 §5, §9, 09 §3.3). */
export function PaletteTree(props: PaletteTreeProps) {
  const { editor, openKeys, toggle, myBlocks } = props;
  const shownKeys = [
    ...listShownKeys(editor.palettes, openKeys),
    ...listMyBlockKeys(myBlocks, openKeys),
  ];
  const roving = useRovingRow(shownKeys);
  const parts = { ...props, tabKey: roving.tabKey };
  return (
    <ul
      role="tree"
      aria-label={editor.findText('editor.palettes')}
      className="rbs-palette-tree"
      onKeyDown={(event) => {
        pressTreeKey(event, toggle);
      }}
      onFocus={roving.noticeFocus}
    >
      {editor.palettes.flatMap((group) => groupRows(parts, group))}
      {myBlockRows(parts)}
    </ul>
  );
}

type SearchResultsProps = { editor: BlockEditor; entries: PaletteEntry[] };

// A block keeps its full name as its key; a template's says it is one, as a block may share its name.
function searchKey(entry: PaletteEntry): string {
  return entry.kind === 'block' ? entry.fullName : `template:${entry.fullName}`;
}

/** The blocks and templates that match a search, as a flat tree with the same keys (08 §5). */
export function SearchResults({ editor, entries }: SearchResultsProps) {
  const roving = useRovingRow(entries.map(searchKey));
  return (
    <ul
      role="tree"
      aria-label={editor.findText('editor.searchResults')}
      className="rbs-palette-tree"
      onKeyDown={(event) => {
        pressTreeKey(event, () => undefined);
      }}
      onFocus={roving.noticeFocus}
    >
      {entries.map((entry) => (
        <EntryRow
          key={searchKey(entry)}
          editor={editor}
          entry={entry}
          rowKey={searchKey(entry)}
          level={1}
          isTabStop={searchKey(entry) === roving.tabKey}
        />
      ))}
    </ul>
  );
}
