import './editor.css';
import { useState } from 'react';
import type { PaletteLook } from '../palette-list';
import { blockColorVariables } from '../themes/theme';
import type { BlockEditor } from './block-editor';
import { PaletteBlockList } from './palette-blocks';

function PaletteChip(props: { palette: PaletteLook; isChosen: boolean; choose: () => void }) {
  const colors = blockColorVariables(props.palette.colorName);
  return (
    <button
      type="button"
      className="rbs-chip"
      aria-pressed={props.isChosen}
      style={{ background: `var(${colors.fill})`, borderColor: `var(${colors.stroke})` }}
      onClick={props.choose}
    >
      {props.palette.title}
    </button>
  );
}

// Search matches the label in the current language and the full name, like `logic.repeat` (08 §5).
function searchBlocks(editor: BlockEditor, query: string): string[] {
  const words = query.trim().toLowerCase();
  const all = editor.palettes.flatMap((group) =>
    group.palettes.flatMap((palette) => palette.blocks),
  );
  return all.filter((fullName) => {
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

// Palettes are grouped under each plugin's title, like Logic (08 §5).
function PaletteGroups(props: {
  editor: BlockEditor;
  chosen: string | undefined;
  choose: (palette: string) => void;
}) {
  return props.editor.palettes.map((group) => (
    <section key={group.plugin} className="rbs-palette-group" aria-label={group.title}>
      <h2>{group.title}</h2>
      <div className="rbs-chips">
        {group.palettes.map((palette) => (
          <PaletteChip
            key={palette.fullName}
            palette={palette}
            isChosen={palette.fullName === props.chosen}
            choose={() => {
              props.choose(palette.fullName);
            }}
          />
        ))}
      </div>
    </section>
  ));
}

/** The palette bar: search, the palettes as chips grouped by plugin, and the chosen palette's blocks. Mount it in `palette.bar` (09 §3.3). */
export function PaletteBar(props: { editor: BlockEditor }) {
  const { editor } = props;
  const { findText } = editor;
  const allPalettes = editor.palettes.flatMap((group) => group.palettes);
  const [chosen, setChosen] = useState(allPalettes[0]?.fullName);
  const [query, setQuery] = useState('');
  const chosenPalette = allPalettes.find((palette) => palette.fullName === chosen);
  const isSearching = query.trim() !== '';
  const blocks = isSearching ? searchBlocks(editor, query) : (chosenPalette?.blocks ?? []);
  const choose = (palette: string): void => {
    setChosen(palette);
    setQuery('');
  };
  return (
    <nav
      ref={(element) => {
        editor.elements.palette = element;
      }}
      className="rbs-palettes"
      aria-label={findText('editor.palettes')}
    >
      <SearchBox words={findText('editor.search')} query={query} setQuery={setQuery} />
      <PaletteGroups editor={editor} chosen={isSearching ? undefined : chosen} choose={choose} />
      <PaletteBlockList
        key={isSearching ? 'search' : chosen}
        editor={editor}
        blocks={blocks}
        label={isSearching ? findText('editor.searchResults') : chosenPalette?.title}
      />
    </nav>
  );
}
