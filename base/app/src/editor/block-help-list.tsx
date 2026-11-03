import './block-help.css';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import type { PaletteEntry, PaletteLook } from '../palette-list';
import { EmptyState } from '../window/EmptyState';
import { ListSearch } from '../window/ListSearch';
import { hasSearch, inWordOrder } from '../window/word-order';
import type { BlockEditor } from './block-editor';
import { PaletteFrame, usePaletteLayout } from './palette-blocks';

/** One block in Block help: its full name and its words. */
type HelpEntry = { fullName: string; label: string; help: string };

/** One palette's blocks in Block help, under the palette's title. */
type HelpSection = { palette: string; title: string; entries: HelpEntry[] };

// The block a palette row stands for: the block itself, or the block a template is shown instead of (04 §11.2).
function blockOfRow(editor: BlockEditor, entry: PaletteEntry): string | undefined {
  if (entry.kind === 'block') return entry.fullName;
  return editor.registry.templates.get(entry.fullName)?.insteadOf;
}

function listPaletteEntries(editor: BlockEditor, palette: PaletteLook): HelpEntry[] {
  const names = palette.entries.flatMap((entry) => blockOfRow(editor, entry) ?? []);
  return [...new Set(names)].flatMap((fullName) => {
    const look = editor.findLook(fullName);
    return look === undefined ? [] : [{ fullName, label: look.text.label, help: look.text.help }];
  });
}

// Only the blocks the palettes show, so a block the preset hides has no help here either (03 §10.2).
function listSections(editor: BlockEditor): HelpSection[] {
  return editor.palettes
    .flatMap((group) => group.palettes)
    .map((palette) => ({
      palette: palette.fullName,
      title: palette.title,
      entries: listPaletteEntries(editor, palette),
    }))
    .filter((section) => section.entries.length > 0);
}

// A search shows one A to Z list; a block in two palettes shows once.
function listMatches(sections: HelpSection[], search: string): HelpEntry[] {
  const byName = new Map(
    sections.flatMap((section) => section.entries).map((entry) => [entry.fullName, entry]),
  );
  const matches = [...byName.values()].filter((entry) =>
    hasSearch(`${entry.label} ${entry.help}`, search),
  );
  return inWordOrder(matches, (entry) => entry.label);
}

// The block is drawn as the palette draws it, with its slots' defaults; its words say the same, so readers skip it.
function HelpRow({ editor, entry }: { editor: BlockEditor; entry: HelpEntry }) {
  const layout = usePaletteLayout(editor, entry.fullName);
  const scale = useStore(editor.workspace, (state) => state.blockScale);
  return (
    <li className="rbs-block-help-entry">
      {layout !== undefined && (
        <span className="rbs-block-help-picture" aria-hidden="true">
          <PaletteFrame layout={layout} scale={scale} />
        </span>
      )}
      <span className="rbs-block-help-words">
        <strong>{entry.label}</strong>
        <span>{entry.help}</span>
      </span>
    </li>
  );
}

function HelpRows({ editor, entries }: { editor: BlockEditor; entries: HelpEntry[] }) {
  return (
    <ul className="rbs-block-help-list">
      {entries.map((entry) => (
        <HelpRow key={entry.fullName} editor={editor} entry={entry} />
      ))}
    </ul>
  );
}

function SearchResults({ editor, matches }: { editor: BlockEditor; matches: HelpEntry[] }) {
  if (matches.length === 0) {
    return <EmptyState icon="blocks" words={editor.findText('window.blockHelp.noMatches')} />;
  }
  return <HelpRows editor={editor} entries={matches} />;
}

/** Block help: every block the palettes show, with its picture and help words, by palette or A to Z while searching (09 §11.1). */
export function BlockHelpList({ editor }: { editor: BlockEditor }): ReactNode {
  const [search, setSearch] = useState('');
  const sections = listSections(editor);
  const isSearching = search.trim() !== '';
  return (
    <>
      <ListSearch
        label={editor.findText('window.blockHelp.search')}
        search={search}
        setSearch={setSearch}
      />
      {isSearching ? (
        <SearchResults editor={editor} matches={listMatches(sections, search)} />
      ) : (
        sections.map((section) => (
          <section key={section.palette} className="rbs-block-help-section">
            <h3>{section.title}</h3>
            <HelpRows editor={editor} entries={section.entries} />
          </section>
        ))
      )}
    </>
  );
}
