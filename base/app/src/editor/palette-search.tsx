import { useState } from 'react';
import { templateTextKey } from '../palette-list';
import type { TemplateBlock } from '@rbs/plugin-api';
import type { BlockLook } from '../block-looks';
import type { PaletteEntry, PaletteGroup, PaletteLook } from '../palette-list';
import type { BlockEditor } from './block-editor';
import { findPluginsOff, myBlockToMoving } from './my-blocks';
import type { NumberedMyBlock } from './my-blocks';
import { newBlocks } from './palette-blocks';
import type { MakeMoving } from './palette-blocks';
import { everyOpeningRow, PaletteTree } from './palette-tree';
import {
  bestRank,
  byRank,
  rankAccentsLast,
  rankEveryWord,
  rankFullName,
  rankLabel,
  rankSearchWords,
  SLOT_NAME,
} from './search-rank';
import type { Ranked } from './search-rank';
import { stackToMoving, templateToMoving } from './template-blocks';

/** What a search found: palettes with only their matching entries, and the matching My Blocks, best first. */
export type SearchFound = { groups: PaletteGroup[]; myBlocks: NumberedMyBlock[] };

// A template is found by its own words and by its top block.
function topBlockName(editor: BlockEditor, entry: PaletteEntry): string {
  if (entry.kind !== 'template') return entry.fullName;
  return editor.registry.templates.get(entry.fullName)?.block.name ?? '';
}

// "do jump" is found by "jump", and by all of its words.
function projectTemplateLabels(block: TemplateBlock, topLabel: string): string[] {
  const values = Object.values(block.slots ?? {}).filter((value) => typeof value === 'string');
  return [...values, [topLabel, ...values].join(' ')];
}

function entryLabels(editor: BlockEditor, entry: PaletteEntry): string[] {
  const topLabel = editor.findLook(topBlockName(editor, entry))?.text.label ?? '';
  if (entry.kind === 'block') return [topLabel];
  if (entry.kind === 'projectTemplate') return projectTemplateLabels(entry.block, topLabel);
  return [editor.findText(templateTextKey(entry.fullName)), topLabel];
}

// Not every block has search words, and findText gives a missing key back as it is.
function findSearchWords(editor: BlockEditor, blockName: string): string {
  const key = `${blockName}.searchWords`;
  const found = editor.findText(key);
  return found === key ? '' : found;
}

// The words on a top block's slots and mouths, and the values it starts with, like the 4 of "repeat 4".
function shownWords(look: BlockLook | undefined): string[] {
  if (look === undefined) return [];
  const { text, definition } = look;
  const values = Object.values(definition.slots ?? {}).map((slot) => slot.default);
  const typedValues = values.filter(
    (value) => typeof value === 'string' || typeof value === 'number',
  );
  return [...Object.values(text.slots), ...Object.values(text.mouths), ...typedValues.map(String)];
}

// Search matches the label, the search words and the full name, like `logic.repeat`, then the names of the
// top block's slots, then each typed word on its own. What matches only without accents comes last.
function rankEntry(editor: BlockEditor, entry: PaletteEntry, words: string): number | undefined {
  const topBlock = topBlockName(editor, entry);
  const labels = entryLabels(editor, entry);
  const searchWords = findSearchWords(editor, topBlock);
  const look = editor.findLook(topBlock);
  const slots = Object.values(look?.text.slots ?? {});
  const known = [...labels, searchWords, entry.fullName, ...shownWords(look)];
  return rankAccentsLast((read) => {
    const typed = read(words);
    const rank = bestRank([
      ...labels.map((label) => rankLabel(read(label), typed)),
      rankSearchWords(read(searchWords), typed),
      rankFullName(entry.fullName, typed),
    ]);
    if (rank !== undefined) return rank;
    if (slots.some((slot) => read(slot).toLowerCase().includes(typed))) return SLOT_NAME;
    return rankEveryWord(known.map(read), typed);
  });
}

// A palette with only its matching entries, best first, ranked by its best entry.
function rankPalette(editor: BlockEditor, palette: PaletteLook, words: string) {
  const found: Ranked<PaletteEntry>[] = palette.entries.flatMap((entry) => {
    const rank = rankEntry(editor, entry, words);
    return rank === undefined ? [] : [{ item: entry, rank }];
  });
  if (found.length === 0) return [];
  const entries = byRank(found);
  return [{ item: { ...palette, entries }, rank: Math.min(...found.map(({ rank }) => rank)) }];
}

// A plugin with only its palettes that found something, ranked by its best palette.
function rankGroup(editor: BlockEditor, group: PaletteGroup, words: string) {
  const found = group.palettes.flatMap((palette) => rankPalette(editor, palette, words));
  if (found.length === 0) return [];
  const palettes = byRank(found);
  return [{ item: { ...group, palettes }, rank: Math.min(...found.map(({ rank }) => rank)) }];
}

function rankMyBlocks(myBlocks: readonly NumberedMyBlock[], words: string): NumberedMyBlock[] {
  return byRank(
    myBlocks.flatMap((numbered) => {
      const rank = rankAccentsLast((read) => rankLabel(read(numbered.myBlock.name), read(words)));
      return rank === undefined ? [] : [{ item: numbered, rank }];
    }),
  );
}

/** Searches the palettes and My Blocks, best match first. */
export function searchPalettes(
  editor: BlockEditor,
  palettes: readonly PaletteGroup[],
  query: string,
  myBlocks: readonly NumberedMyBlock[],
): SearchFound {
  const words = query.trim().toLowerCase();
  const groups = byRank(palettes.flatMap((group) => rankGroup(editor, group, words)));
  return { groups, myBlocks: rankMyBlocks(myBlocks, words) };
}

function entryToMoving(editor: BlockEditor, entry: PaletteEntry) {
  if (entry.kind === 'block') return newBlocks(editor, entry.fullName);
  const project = editor.source.read();
  if (entry.kind === 'projectTemplate') return stackToMoving(editor.registry, project, entry.block);
  return templateToMoving(editor.registry, project, entry.fullName);
}

// A My Block that needs a plugin that is off can't be used, just like its row.
function usableMyBlock(editor: BlockEditor, text: string) {
  const moving = myBlockToMoving(editor, text);
  if (moving === undefined || findPluginsOff(editor, moving).length > 0) return undefined;
  return moving;
}

/** Makes the blocks of the first row the search shows, or undefined when it found nothing. */
export function topResult(editor: BlockEditor, found: SearchFound): MakeMoving | undefined {
  const entry = found.groups[0]?.palettes[0]?.entries[0];
  if (entry !== undefined) return () => entryToMoving(editor, entry);
  const myBlock = found.myBlocks[0]?.myBlock;
  if (myBlock !== undefined) return () => usableMyBlock(editor, myBlock.text);
  return undefined;
}

// Rows closed during a search belong to that search only: new words open every row again.
function useClosedRows(query: string) {
  const [closed, setClosed] = useState<{ query: string; keys: string[] }>({ query, keys: [] });
  const closedKeys = closed.query === query ? closed.keys : [];
  function toggle(key: string, isOpen: boolean): void {
    const others = closedKeys.filter((closedKey) => closedKey !== key);
    setClosed({ query, keys: isOpen ? others : [...others, key] });
  }
  return { closedKeys, toggle };
}

type SearchTreeProps = { editor: BlockEditor; query: string; found: SearchFound };

/** The blocks and templates a search found, in their plugins and palettes, all opened. The stored open rows are untouched, so the tree comes back as it was. */
export function SearchTree({ editor, query, found }: SearchTreeProps) {
  const { closedKeys, toggle } = useClosedRows(query);
  const { groups, myBlocks } = found;
  if (groups.length === 0 && myBlocks.length === 0) {
    return <p className="rbs-search-empty">{editor.findText('editor.noResults')}</p>;
  }
  const openKeys = everyOpeningRow(groups, myBlocks).filter((key) => !closedKeys.includes(key));
  return (
    <PaletteTree
      editor={editor}
      groups={groups}
      label={editor.findText('editor.searchResults')}
      openKeys={openKeys}
      toggle={toggle}
      myBlocks={myBlocks}
    />
  );
}
