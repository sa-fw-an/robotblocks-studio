import { useContext, useMemo, useRef } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useStore } from 'zustand';
import { useStartAdding } from '../access/access-hooks';
import type { PaletteMoving } from '../access/edit-rules';
import type { Spot } from '../spots';
import { BlocksLinkContext } from '../window/rail/blocks-link';
import type { BlockEditor } from './block-editor';
import { findClearView } from './block-in-view';
import { BlockPicture } from './block-parts';
import { makeNewBlock } from './block-steps';
import { cancelDrag, clientPoint, endDrag, findGrab, moveDrag, startDrag } from './drag-control';
import { makeMoveStep } from './move-step';
import { findOpenPlace } from './open-place';
import type { BlockBox, StackLayout } from './layout-types';
import type { MovingBlocks } from './moving-blocks';
import { followPress } from './pointer-press';
import { toWorld } from './workspace-view';

// A block added with a tap or Enter lands near the top-left of the clear part of the view, below any stack already there.
const ADD_MARGIN = 40;

/** A new block with its slots' defaults, as a palette row adds it. */
export function newBlocks(editor: BlockEditor, fullName: string): MovingBlocks | undefined {
  const definition = editor.registry.blocks.get(fullName);
  if (definition === undefined) return undefined;
  const loose = makeNewBlock(fullName, definition, editor.source.read());
  return { kind: 'new', top: loose.top, blocks: loose.blocks };
}

/** Makes the new blocks a palette row adds: a block with its defaults, or a My Block's copies. Called for each use, for new ids. */
export type MakeMoving = () => MovingBlocks | undefined;

/** A tap adds the row's blocks as a new stack in view, as one edit step: the touch path. */
export function addToView(editor: BlockEditor, makeMoving: MakeMoving): void {
  const moving = makeMoving();
  if (moving === undefined) return;
  const project = editor.source.read();
  const clear = findClearView(editor);
  const inView = { x: (clear?.left ?? 0) + ADD_MARGIN, y: (clear?.top ?? 0) + ADD_MARGIN };
  const corner = toWorld(editor.workspace.getState().camera, inView);
  const start = { x: Math.round(corner.x), y: Math.round(corner.y) };
  const at = findOpenPlace(editor.layoutsFor(project), start, editor.layoutMoving(project, moving));
  const spot: Spot = { kind: 'newStack', x: at.x, y: at.y };
  const step = makeMoveStep(project, editor.registry, moving, spot);
  if (step !== undefined) editor.source.apply(step);
}

// A finger that moves more up or down than sideways is scrolling the palette list, not taking a
// block out: the list keeps normal scrolling, and on a phone a drag would close the drawer.
function isScrollingList(start: ReactPointerEvent, moved: PointerEvent): boolean {
  if (moved.pointerType === 'mouse') return false;
  return Math.abs(moved.clientY - start.clientY) > Math.abs(moved.clientX - start.clientX);
}

// Dragging a palette row out makes its new blocks, like a block with its slots' defaults.
// A finger held still first picks the block up, so it then drags out in any direction, even up or down.
function pressPaletteBlock(
  editor: BlockEditor,
  makeMoving: MakeMoving,
  event: ReactPointerEvent,
  onPickUp: (isTakingOut: boolean) => void,
): void {
  if (event.button !== 0) return;
  // The grab is in world px, and the palette draws blocks at the block size.
  // Measured from the drawn block, not from its row, which is indented in the tree.
  const drawn = event.currentTarget.querySelector('.rbs-palette-frame') ?? event.currentTarget;
  const grab = findGrab(event, drawn, editor.workspace.getState().blockScale);
  let isHeld = false;
  followPress(event, {
    doesHoldPickUp: true,
    onTap: () => undefined,
    onLongPress: () => {
      isHeld = true;
      onPickUp(true);
    },
    onDragStart: (moved) => {
      const isScrolling = !isHeld && isScrollingList(event, moved);
      onPickUp(!isScrolling);
      if (isScrolling) return;
      const moving = makeMoving();
      if (moving !== undefined) startDrag(editor, moving, moved, grab);
    },
    onDragMove: (moved) => {
      moveDrag(editor, clientPoint(moved));
    },
    onDragEnd: (moved) => {
      endDrag(editor, moved);
    },
    onDragCancel: () => {
      cancelDrag(editor);
    },
  });
}

/** The press handlers of a palette row: a tap adds its blocks in view, a drag takes them out.
 * `onTakenOut` runs as a drag starts or a tap adds, so a help panel over the blocks can make way. */
export function usePaletteRowPress(
  editor: BlockEditor,
  makeMoving: MakeMoving,
  onTakenOut?: () => void,
) {
  // A drag or a long press that ends on its own palette row also clicks it; that click must not add a block.
  const wasDragged = useRef(false);
  const link = useContext(BlocksLinkContext);
  return {
    onPointerDown: (event: ReactPointerEvent) => {
      wasDragged.current = false;
      pressPaletteBlock(editor, makeMoving, event, (isTakingOut) => {
        wasDragged.current = true;
        if (isTakingOut) onTakenOut?.();
      });
    },
    onClick: () => {
      if (!wasDragged.current) {
        addToView(editor, makeMoving);
        onTakenOut?.();
        link?.tellBlocksAdded();
      }
      wasDragged.current = false;
    },
  };
}

/** A block's label and the values it shows, like "repeat 4", leaving out empty words: what a screen reader reads for its picture. */
export function boxWords(box: BlockBox): string {
  return [box.label, ...box.slots.map((slot) => slot.fullText)].filter(Boolean).join(' ');
}

// A palette block is named by its top block's words, like "repeat 4".
function paletteBlockName(layout: StackLayout): string {
  const top = layout.boxes.find((box) => box.id === layout.top);
  return top === undefined ? '' : boxWords(top);
}

/** Every word a stack's picture shows, block by block, like "repeat 4 forward 100", so a button showing it can be named by what it shows. */
export function stackWords(layout: StackLayout): string {
  return layout.boxes.map(boxWords).filter(Boolean).join(' ');
}

/** A palette block, drawn like the new block it adds, laid out once. Undefined for a block no plugin that is on adds. */
export function usePaletteLayout(editor: BlockEditor, fullName: string) {
  return useMemo(() => {
    const moving = newBlocks(editor, fullName);
    return moving === undefined ? undefined : editor.layoutMoving(editor.source.read(), moving);
  }, [editor, fullName]);
}

/** The drawn blocks of a palette row, at the block size setting, as the workspace draws blocks at 100%. */
export function PaletteFrame({ layout, scale }: { layout: StackLayout; scale: number }) {
  return (
    <span
      className="rbs-palette-frame"
      style={{ width: layout.width * scale, height: layout.height * scale }}
    >
      <span className="rbs-palette-picture" style={{ transform: `scale(${scale})` }}>
        {layout.boxes.map((box) => (
          <BlockPicture key={box.id} box={box} />
        ))}
      </span>
    </span>
  );
}

// Enter adds the row at the focused spot, in keyboard move mode; the key is then used up.
function takeEnter(event: KeyboardEvent): boolean {
  if (event.key !== 'Enter') return false;
  event.preventDefault();
  return true;
}

/** Where a palette row sits in the tree, as each kind of row is given it. */
export type PaletteRowPlace = {
  editor: BlockEditor;
  // The row's own name in the tree; a block can sit in more than one palette.
  rowKey: string;
  // How deep the row sits in the palette tree: 3 under a plugin and a palette, 1 in search results.
  level: number;
  // Only one row of the tree is in the Tab order at a time.
  isTabStop: boolean;
};

type PaletteRowProps = PaletteRowPlace & {
  makeMoving: MakeMoving;
  adding: PaletteMoving;
  children: ReactNode;
};

/** One row in the palette tree, for a block or a template. Tap adds it, drag takes it out, Enter adds it at the focused spot. */
export function PaletteRow(props: PaletteRowProps) {
  const startAdding = useStartAdding();
  const press = usePaletteRowPress(props.editor, props.makeMoving);
  return (
    <li
      role="treeitem"
      aria-level={props.level}
      data-key={props.rowKey}
      className="rbs-palette-block"
      tabIndex={props.isTabStop ? 0 : -1}
      {...press}
      onKeyDown={(event) => {
        if (takeEnter(event)) startAdding(props.adding);
      }}
    >
      {props.children}
    </li>
  );
}

/** One block in the palette tree, drawn with its slots' defaults. */
export function PaletteBlock(props: PaletteRowPlace & { fullName: string }) {
  const { editor, fullName } = props;
  const layout = usePaletteLayout(editor, fullName);
  const scale = useStore(editor.workspace, (state) => state.blockScale);
  if (layout === undefined) return null;
  return (
    <PaletteRow
      {...props}
      makeMoving={() => newBlocks(editor, fullName)}
      adding={{ kind: 'new', fullName }}
    >
      <PaletteFrame layout={layout} scale={scale} />
      <span className="rbs-palette-name">{paletteBlockName(layout)}</span>
    </PaletteRow>
  );
}
