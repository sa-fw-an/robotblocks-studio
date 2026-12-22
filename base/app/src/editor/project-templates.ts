import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import { listTemplateBlocks } from '@rbs/kernel';
import type { Registry } from '@rbs/kernel';
import type { Project, TemplateBlock } from '@rbs/plugin-api';
import type { PaletteEntry, PaletteGroup } from '../palette-list';
import type { BlockEditor } from './block-editor';

// A plugin may name a block of a plugin that is off now: that one is left out.
function listProjectTemplates(registry: Registry, project: Project): TemplateBlock[] {
  return [...registry.projectTemplates.values()]
    .flatMap((listTemplates) => listTemplates(project))
    .filter((top) => listTemplateBlocks(top).every((block) => registry.blocks.has(block.name)));
}

// They come last, so many of them never push the palette's own blocks apart. Each goes where its top
// block has a row, so a palette that hides the block hides these too.
function addToEntries(entries: PaletteEntry[], templates: TemplateBlock[]): PaletteEntry[] {
  const shownBlocks = new Set(
    entries.filter((entry) => entry.kind === 'block').map((entry) => entry.fullName),
  );
  const made = templates
    .filter((block) => shownBlocks.has(block.name))
    .map((block): PaletteEntry => ({ kind: 'projectTemplate', fullName: block.name, block }));
  return [...entries, ...made];
}

function addToGroups(groups: PaletteGroup[], templates: TemplateBlock[]): PaletteGroup[] {
  return groups.map((group) => ({
    ...group,
    palettes: group.palettes.map((palette) => ({
      ...palette,
      entries: addToEntries(palette.entries, templates),
    })),
  }));
}

/** The editor's palettes with the project templates the plugins make now, like "do jump" for the action jump. */
export function useLivePalettes(editor: BlockEditor): PaletteGroup[] {
  const lastTemplates = useRef<TemplateBlock[]>([]);
  const subscribe = useCallback(
    (listener: () => void) => editor.source.subscribe(listener),
    [editor],
  );
  const templates = useSyncExternalStore(subscribe, () => {
    const now = listProjectTemplates(editor.registry, editor.source.read());
    // The same list object while nothing in it changed, so other edits don't redraw the palettes.
    if (JSON.stringify(now) !== JSON.stringify(lastTemplates.current)) lastTemplates.current = now;
    return lastTemplates.current;
  });
  return useMemo(() => addToGroups(editor.palettes, templates), [editor, templates]);
}
