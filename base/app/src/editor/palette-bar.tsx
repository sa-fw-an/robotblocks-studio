import './editor.css';
import { useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useStartAdding } from '../access/access-hooks';
import type { PaletteLook } from '../palette-list';
import type { Spot } from '../spots';
import { blockColorVariables } from '../themes/theme';
import type { BlockEditor } from './block-editor';
import { BlockPicture } from './block-parts';
import { makeNewBlock } from './block-steps';
import { cancelDrag, endDrag, moveDrag, startDrag } from './drag-control';
import { makeMoveStep } from './move-step';
import type { StackLayout } from './layout-types';
import type { MovingBlocks } from './moving-blocks';
import { followPress } from './pointer-press';
import { toWorld } from './workspace-view';

// A block added with a tap or Enter lands near the top-left of the view, not on top of the last one.
const ADD_MARGIN = 40;

function newBlocks(editor: BlockEditor, fullName: string): MovingBlocks | undefined {
  const definition = editor.registry.blocks.get(fullName);
  if (definition === undefined) return undefined;
  const loose = makeNewBlock(fullName, definition, editor.source.read());
  return { kind: 'new', top: loose.top, blocks: loose.blocks };
}

// A tap adds the block as a new stack in view, as one edit step: the touch path.
function addToView(editor: BlockEditor, fullName: string): void {
  const moving = newBlocks(editor, fullName);
  if (moving === undefined) return;
  const at = toWorld(editor.workspace.getState().camera, { x: ADD_MARGIN, y: ADD_MARGIN });
  const spot: Spot = { kind: 'newStack', x: Math.round(at.x), y: Math.round(at.y) };
  const step = makeMoveStep(editor.source.read(), editor.registry, moving, spot);
  if (step !== undefined) editor.source.apply(step);
}

// Dragging a palette block out makes a new block with its slots' defaults (08 §5, §6.1).
function pressPaletteBlock(
  editor: BlockEditor,
  fullName: string,
  event: ReactPointerEvent,
  onDragStart: () => void,
): void {
  if (event.button !== 0) return;
  const rect = event.currentTarget.getBoundingClientRect();
  const grab = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  followPress(event, {
    onTap: () => undefined,
    onLongPress: () => undefined,
    onDragStart: (moved) => {
      onDragStart();
      const moving = newBlocks(editor, fullName);
      if (moving !== undefined) startDrag(editor, moving, moved, grab);
    },
    onDragMove: (moved) => {
      moveDrag(editor, moved);
    },
    onDragEnd: (moved) => {
      endDrag(editor, moved);
    },
    onDragCancel: () => {
      cancelDrag(editor);
    },
  });
}

// Named by its label and the values it shows, like "repeat 4": the words a screen reader reads for the picture (08 §14).
function paletteBlockName(layout: StackLayout): string {
  const top = layout.boxes.find((box) => box.id === layout.top);
  return [top?.label ?? '', ...(top?.slots.map((slot) => slot.fullText) ?? [])].join(' ').trim();
}

// A palette block is drawn like the new block it adds, laid out once.
function usePaletteLayout(editor: BlockEditor, fullName: string) {
  return useMemo(() => {
    const moving = newBlocks(editor, fullName);
    return moving === undefined ? undefined : editor.layoutMoving(editor.source.read(), moving);
  }, [editor, fullName]);
}

function PaletteBlock(props: { editor: BlockEditor; fullName: string }) {
  const { editor, fullName } = props;
  const startAdding = useStartAdding();
  // A drag that ends on its own palette button also clicks it; that click must not add a second block.
  const wasDragged = useRef(false);
  const layout = usePaletteLayout(editor, fullName);
  if (layout === undefined) return null;
  return (
    <li>
      <button
        type="button"
        className="rbs-palette-block"
        style={{ width: layout.width, height: layout.height }}
        onPointerDown={(event) => {
          wasDragged.current = false;
          pressPaletteBlock(editor, fullName, event, () => {
            wasDragged.current = true;
          });
        }}
        onClick={() => {
          if (!wasDragged.current) addToView(editor, fullName);
          wasDragged.current = false;
        }}
        onKeyDown={(event) => {
          // Enter adds the block at the focused spot, in keyboard move mode (08 §13.3 "P").
          if (event.key !== 'Enter') return;
          event.preventDefault();
          startAdding(fullName);
        }}
      >
        {layout.boxes.map((box) => (
          <BlockPicture key={box.id} box={box} />
        ))}
        <span className="rbs-palette-name">{paletteBlockName(layout)}</span>
      </button>
    </li>
  );
}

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
      <ul
        className="rbs-palette-blocks"
        aria-label={isSearching ? findText('editor.searchResults') : chosenPalette?.title}
      >
        {blocks.map((fullName) => (
          <PaletteBlock key={fullName} editor={editor} fullName={fullName} />
        ))}
      </ul>
    </nav>
  );
}
