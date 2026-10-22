import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useStore } from 'zustand';
import { useStartAdding } from '../access/access-hooks';
import type { Spot } from '../spots';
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
  // The grab is in world px, and the palette draws blocks at the block size (09 §8.1).
  const scale = editor.workspace.getState().blockScale;
  const grab = { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale };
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

// Drawn at the block size setting, as the workspace draws blocks at 100% (09 §8.1).
function PalettePicture(props: { layout: StackLayout; scale: number }) {
  return (
    <span className="rbs-palette-picture" style={{ transform: `scale(${props.scale})` }}>
      {props.layout.boxes.map((box) => (
        <BlockPicture key={box.id} box={box} />
      ))}
    </span>
  );
}

type PaletteBlockProps = {
  editor: BlockEditor;
  fullName: string;
  // Only one block of the list is in the Tab order at a time (08 §13.3).
  isTabStop: boolean;
  onFocus: () => void;
};

function PaletteBlock(props: PaletteBlockProps) {
  const { editor, fullName } = props;
  const startAdding = useStartAdding();
  // A drag that ends on its own palette button also clicks it; that click must not add a second block.
  const wasDragged = useRef(false);
  const layout = usePaletteLayout(editor, fullName);
  const scale = useStore(editor.workspace, (state) => state.blockScale);
  if (layout === undefined) return null;
  return (
    <li>
      <button
        type="button"
        className="rbs-palette-block"
        style={{ width: layout.width * scale, height: layout.height * scale }}
        tabIndex={props.isTabStop ? 0 : -1}
        onFocus={props.onFocus}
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
        <PalettePicture layout={layout} scale={scale} />
        <span className="rbs-palette-name">{paletteBlockName(layout)}</span>
      </button>
    </li>
  );
}

// Arrow keys step through the blocks and stop at either end; Home and End jump there (08 §13.3).
const STEP_BY_KEY: Record<string, number> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

function findNextIndex(key: string, index: number, count: number): number | undefined {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const step = STEP_BY_KEY[key];
  if (step === undefined) return undefined;
  return Math.min(count - 1, Math.max(0, index + step));
}

type PaletteBlockListProps = { editor: BlockEditor; blocks: string[]; label: string | undefined };

/** The chosen palette's blocks: one Tab stop, where arrow keys choose a block and Enter adds it (08 §13.3 "P"). */
export function PaletteBlockList({ editor, blocks, label }: PaletteBlockListProps) {
  const [focusIndex, setFocusIndex] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  function moveFocus(event: KeyboardEvent): void {
    const next = findNextIndex(event.key, focusIndex, blocks.length);
    if (next === undefined) return;
    event.preventDefault();
    setFocusIndex(next);
    list.current?.querySelectorAll<HTMLElement>('.rbs-palette-block')[next]?.focus();
  }
  return (
    <ul ref={list} className="rbs-palette-blocks" aria-label={label} onKeyDown={moveFocus}>
      {blocks.map((fullName, index) => (
        <PaletteBlock
          key={fullName}
          editor={editor}
          fullName={fullName}
          isTabStop={index === focusIndex}
          onFocus={() => {
            setFocusIndex(index);
          }}
        />
      ))}
    </ul>
  );
}
