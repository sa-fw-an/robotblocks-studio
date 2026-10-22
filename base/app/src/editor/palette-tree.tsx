import type { ReactNode } from 'react';
import type { PaletteGroup, PaletteLook } from '../palette-list';
import { blockColorVariables } from '../themes/theme';
import type { BlockEditor } from './block-editor';
import { PaletteBlock } from './palette-blocks';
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

function blockKey(palette: PaletteLook, fullName: string): string {
  return `block:${palette.fullName}/${fullName}`;
}

// Every row the tree draws now, in reading order: rows inside a closed row are not drawn.
function listShownKeys(groups: PaletteGroup[], openKeys: string[]): string[] {
  return groups.flatMap((group) => {
    if (!openKeys.includes(groupKey(group))) return [groupKey(group)];
    const inside = group.palettes.flatMap((palette) => {
      if (!openKeys.includes(paletteKey(palette))) return [paletteKey(palette)];
      return [paletteKey(palette), ...palette.blocks.map((name) => blockKey(palette, name))];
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

// A small box in the palette's block colour, so a row is easy to find (08 §5).
function Swatch({ palette }: { palette: PaletteLook }) {
  const colors = blockColorVariables(palette.colorName);
  const style = { background: `var(${colors.fill})`, borderColor: `var(${colors.stroke})` };
  return <span className="rbs-tree-swatch" aria-hidden="true" style={style} />;
}

type PaletteTreeProps = {
  editor: BlockEditor;
  openKeys: string[];
  toggle: ToggleRow;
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
  const blocks = palette.blocks.map((fullName) => (
    <PaletteBlock
      key={blockKey(palette, fullName)}
      editor={editor}
      fullName={fullName}
      rowKey={blockKey(palette, fullName)}
      level={3}
      isTabStop={blockKey(palette, fullName) === tabKey}
    />
  ));
  return [row, ...blocks];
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

/** The palettes as a tree: each plugin opens to its palettes, each palette opens to its blocks (08 §5, 09 §3.3). */
export function PaletteTree(props: PaletteTreeProps) {
  const { editor, openKeys, toggle } = props;
  const roving = useRovingRow(listShownKeys(editor.palettes, openKeys));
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
    </ul>
  );
}

type SearchResultsProps = { editor: BlockEditor; blocks: string[] };

/** The blocks that match a search, as a flat tree with the same keys (08 §5). */
export function SearchResults({ editor, blocks }: SearchResultsProps) {
  const roving = useRovingRow(blocks);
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
      {blocks.map((fullName) => (
        <PaletteBlock
          key={fullName}
          editor={editor}
          fullName={fullName}
          rowKey={fullName}
          level={1}
          isTabStop={fullName === roving.tabKey}
        />
      ))}
    </ul>
  );
}
