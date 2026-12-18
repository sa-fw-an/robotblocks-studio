import type { PaletteEntry, PaletteGroup, PaletteLook } from '../palette-list';
import { FamilyShape } from '../window/rail/family-shape';
import type { BlockEditor } from './block-editor';
import { MY_BLOCKS_KEY, myBlockKey, MyBlockRow } from './my-block-rows';
import type { NumberedMyBlock } from './my-blocks';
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

// Like `block:flow/logic.switch` or `template:flow/logic.switch`.
function entryKey(palette: PaletteLook, entry: PaletteEntry): string {
  return `${entry.kind}:${palette.fullName}/${entry.fullName}`;
}

type EntryRowProps = PaletteRowPlace & { entry: PaletteEntry };

// A block row or a template row: both add with a tap, a drag or Enter.
function EntryRow({ entry, ...props }: EntryRowProps) {
  if (entry.kind === 'template') return <PaletteTemplate {...props} fullName={entry.fullName} />;
  return <PaletteBlock {...props} fullName={entry.fullName} />;
}

// A plugin with one palette gets no row of its own: its palette row sits at the top, so it opens once, not twice.
function hasOwnRow(group: PaletteGroup): boolean {
  return group.palettes.length > 1;
}

/** Every row that opens: each plugin with two or more palettes, each palette, and My Blocks once there is one. */
export function everyOpeningRow(
  groups: PaletteGroup[],
  myBlocks: readonly NumberedMyBlock[],
): string[] {
  const rows = groups.flatMap((group) => {
    const palettes = group.palettes.map(paletteKey);
    return hasOwnRow(group) ? [groupKey(group), ...palettes] : palettes;
  });
  return myBlocks.length === 0 ? rows : [...rows, MY_BLOCKS_KEY];
}

// My Blocks come last, under their own heading, once there is one.
function listMyBlockKeys(myBlocks: readonly NumberedMyBlock[], openKeys: string[]): string[] {
  if (myBlocks.length === 0) return [];
  if (!openKeys.includes(MY_BLOCKS_KEY)) return [MY_BLOCKS_KEY];
  return [MY_BLOCKS_KEY, ...myBlocks.map(({ index }) => myBlockKey(index))];
}

// Every row the tree draws now, in reading order: rows inside a closed row are not drawn.
function listShownKeys(groups: PaletteGroup[], openKeys: string[]): string[] {
  return groups.flatMap((group) => {
    const inside = group.palettes.flatMap((palette) => {
      if (!openKeys.includes(paletteKey(palette))) return [paletteKey(palette)];
      return [paletteKey(palette), ...palette.entries.map((entry) => entryKey(palette, entry))];
    });
    if (!hasOwnRow(group)) return inside;
    if (!openKeys.includes(groupKey(group))) return [groupKey(group)];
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
  // A palette's row shows its colour, is drawn as a palette, not a heading, and names its palette, so the
  // rail can tell which palette is in view.
  palette?: PaletteLook;
};

// A row that opens and closes: a tap on it, or the arrow keys (WAI-ARIA tree pattern).
// The rows are one flat list; each says its depth with aria-level, so its name is only its own words.
function OpeningRow({ rowKey, level, words, isOpen, tabKey, toggle, palette }: RowProps) {
  return (
    <li
      role="treeitem"
      aria-level={level}
      aria-expanded={isOpen}
      data-key={rowKey}
      data-palette={palette?.fullName}
      className={
        palette === undefined ? 'rbs-tree-row rbs-tree-heading' : 'rbs-tree-row rbs-tree-palette'
      }
      tabIndex={rowKey === tabKey ? 0 : -1}
      onClick={() => {
        toggle(rowKey, !isOpen);
      }}
    >
      <span className="rbs-tree-arrow" aria-hidden="true" />
      {palette !== undefined && <FamilyShape colorName={palette.colorName} />}
      <span className="rbs-tree-words">{words}</span>
    </li>
  );
}

type PaletteTreeProps = {
  editor: BlockEditor;
  // All the palettes, or only those with blocks a search found.
  groups: PaletteGroup[];
  label: string;
  openKeys: string[];
  toggle: ToggleRow;
  myBlocks: readonly NumberedMyBlock[];
};

type RowsParts = PaletteTreeProps & { tabKey: string | undefined };

// A palette's row, then its blocks when it is open. It sits at level 1 when its plugin has no row of its own.
function paletteRows(
  { editor, openKeys, toggle, tabKey }: RowsParts,
  palette: PaletteLook,
  level: number,
) {
  const isOpen = openKeys.includes(paletteKey(palette));
  const row = (
    <OpeningRow
      key={paletteKey(palette)}
      rowKey={paletteKey(palette)}
      level={level}
      words={palette.title}
      isOpen={isOpen}
      tabKey={tabKey}
      toggle={toggle}
      palette={palette}
    />
  );
  if (!isOpen) return [row];
  const entries = palette.entries.map((entry) => (
    <EntryRow
      key={entryKey(palette, entry)}
      editor={editor}
      entry={entry}
      rowKey={entryKey(palette, entry)}
      level={level + 1}
      isTabStop={entryKey(palette, entry) === tabKey}
    />
  ));
  return [row, ...entries];
}

// A plugin's row, then its palettes' rows when it is open; or just the palette, when it is the only one.
function groupRows(parts: RowsParts, group: PaletteGroup) {
  if (!hasOwnRow(group)) return group.palettes.flatMap((palette) => paletteRows(parts, palette, 1));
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
  return [row, ...group.palettes.flatMap((palette) => paletteRows(parts, palette, 2))];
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
  const blocks = myBlocks.map(({ myBlock, index }) => (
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

/** The palettes as a tree: a plugin with two or more palettes opens to them, each palette opens to its blocks; My Blocks last. */
export function PaletteTree(props: PaletteTreeProps) {
  const { groups, label, openKeys, toggle, myBlocks } = props;
  const shownKeys = [...listShownKeys(groups, openKeys), ...listMyBlockKeys(myBlocks, openKeys)];
  const roving = useRovingRow(shownKeys);
  const parts = { ...props, tabKey: roving.tabKey };
  return (
    <ul
      role="tree"
      aria-label={label}
      className="rbs-palette-tree"
      onKeyDown={(event) => {
        pressTreeKey(event, toggle);
      }}
      onFocus={roving.noticeFocus}
    >
      {groups.flatMap((group) => groupRows(parts, group))}
      {myBlockRows(parts)}
    </ul>
  );
}
