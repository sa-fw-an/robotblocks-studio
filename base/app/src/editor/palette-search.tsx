import { useState } from 'react';
import { templateTextKey } from '../palette-list';
import type { PaletteEntry, PaletteGroup, PaletteLook } from '../palette-list';
import type { BlockEditor } from './block-editor';
import { everyOpeningRow, PaletteTree } from './palette-tree';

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
function matchesSearch(editor: BlockEditor, entry: PaletteEntry, words: string): boolean {
  return [...entryWords(editor, entry), entry.fullName].some((text) =>
    text.toLowerCase().includes(words),
  );
}

// A palette with only the entries that match; a palette or plugin with none is left out.
function searchGroups(editor: BlockEditor, query: string): PaletteGroup[] {
  const words = query.trim().toLowerCase();
  function keepMatches(palette: PaletteLook): PaletteLook {
    const entries = palette.entries.filter((entry) => matchesSearch(editor, entry, words));
    return { ...palette, entries };
  }
  return editor.palettes
    .map((group) => ({
      ...group,
      palettes: group.palettes.map(keepMatches).filter((palette) => palette.entries.length > 0),
    }))
    .filter((group) => group.palettes.length > 0);
}

/** The blocks and templates a search found, in their plugins and palettes, all opened (08 §5).
 * Rows closed here are forgotten with the search, so the tree comes back as it was. Give it `key={query}`. */
export function SearchTree({ editor, query }: { editor: BlockEditor; query: string }) {
  const [closedKeys, setClosedKeys] = useState<string[]>([]);
  const groups = searchGroups(editor, query);
  if (groups.length === 0) {
    return <p className="rbs-search-empty">{editor.findText('editor.noResults')}</p>;
  }
  const openKeys = everyOpeningRow(groups, []).filter((key) => !closedKeys.includes(key));
  function toggle(key: string, isOpen: boolean): void {
    setClosedKeys((closed) =>
      isOpen ? closed.filter((closedKey) => closedKey !== key) : [...closed, key],
    );
  }
  return (
    <PaletteTree
      editor={editor}
      groups={groups}
      label={editor.findText('editor.searchResults')}
      openKeys={openKeys}
      toggle={toggle}
      myBlocks={[]}
    />
  );
}
