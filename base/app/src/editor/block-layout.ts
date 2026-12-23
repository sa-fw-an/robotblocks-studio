import {
  ARM_WIDTH,
  BLOCK_FONT_SIZE,
  drawOutline,
  END_POINT_DEPTH,
  FOOT_HEIGHT,
  listChain,
  MIN_BODY_WIDTH,
  PLUG_WIDTH,
  ROW_HEIGHT,
  START_CAP_HEIGHT,
  TEXT_PADDING,
} from '@rbs/plugin-api';
import type { BlockId, ProjectBlock, Stack } from '@rbs/plugin-api';
import type { BlockLook } from '../block-looks';
import { isSlotHidden, readBlockForm } from './block-form';
import type { BlockForm } from './block-form';
import { isSamePieces, moveBox } from './block-pieces';
import type { HeldPiece, SavedPiece } from './block-pieces';
import { shortNameOf } from '../full-name';
import { fillWords } from '../window/language-files';
import { BADGE_FONT_SIZE, BADGE_PADDING, SLOT_NAME_FONT_SIZE } from './geometry';
import { countHiddenBlocks } from './hidden-blocks';
import type { BlockBox, HiddenBadge, LayoutParts, Piece, StackLayout } from './layout-types';
import { layoutPlainSlot, layoutSlots } from './slot-layout';
import type { SlotColumn } from './slot-layout';

type Size = { width: number; height: number };
// The boxes laid out so far, and the pieces of the blocks laid out directly at this level.
type Layout = LayoutParts & { boxes: BlockBox[]; held: HeldPiece[] };
type Place = { x: number; y: number; depth: number; isInSlot: boolean };
type MouthColumn = {
  places: BlockBox['mouths'];
  plan: { top: number; bottom: number }[];
  width: number;
  bottom: number;
};

function widest(layout: Layout, words: readonly string[], fontSize: number): number {
  return Math.max(0, ...words.map((word) => layout.measureText(word, fontSize)));
}

// One block of the project, read once: its data, form, look and label.
type Reading = {
  id: BlockId;
  block: ProjectBlock;
  form: BlockForm;
  look: BlockLook | undefined;
  label: string;
  // The "…3" badge's words on a collapsed block, saying how many blocks it hides.
  hiddenWords: string | undefined;
};

// A Value's plug sits on its left, inside its width, so its words and mouth start after it.
function plugWidthOf(form: BlockForm): number {
  return form.shape === 'value' || form.shape === 'yes-no' ? PLUG_WIDTH : 0;
}

function readHiddenWords(layout: Layout, id: BlockId, block: ProjectBlock): string | undefined {
  if (block.collapsed !== true) return undefined;
  const count = countHiddenBlocks(layout.project, id);
  return fillWords(layout.findText('editor.hiddenCount'), { count });
}

function readBlock(layout: Layout, id: BlockId, isInSlot: boolean): Reading {
  const block = layout.project.blocks[id];
  if (block === undefined) throw new Error(`There is no block with the id ${id}`);
  const look = layout.findLook(block.name);
  const form = readBlockForm((name) => layout.findLook(name)?.definition, block, isInSlot);
  // A placeholder has no words of its own, so it shows its name without the plugin.
  const label = look?.text.label ?? shortNameOf(block.name);
  return { id, block, form, look, label, hiddenWords: readHiddenWords(layout, id, block) };
}

// The badge sits just after the label, a word's gap away.
function placeHiddenBadge(
  layout: Layout,
  { form, label, hiddenWords }: Reading,
): HiddenBadge | undefined {
  if (hiddenWords === undefined) return undefined;
  const labelEnd = plugWidthOf(form) + TEXT_PADDING + layout.measureText(label, BLOCK_FONT_SIZE);
  const left = Math.ceil(labelEnd + TEXT_PADDING);
  const width = Math.ceil(layout.measureText(hiddenWords, BADGE_FONT_SIZE) + 2 * BADGE_PADDING);
  return { words: hiddenWords, left, width };
}

// The words sit on the left and the block is as wide as they need, down to a minimum.
function measureBody(layout: Layout, reading: Reading): number {
  const { block, form, look, label } = reading;
  const shownSlots = Object.entries(form.slots).filter(
    ([slot, definition]) => !isSlotHidden(definition, block.slots?.[slot]),
  );
  const slotNames = shownSlots.map(([slot]) => look?.text.slots[slot] ?? slot);
  // The slots' plugs reach a plug's width inside the body, so the words must end before them.
  const plugRoom = slotNames.length > 0 ? PLUG_WIDTH : 0;
  const nameWidth =
    slotNames.length >= 2 ? widest(layout, slotNames, SLOT_NAME_FONT_SIZE) + TEXT_PADDING : 0;
  const badge = placeHiddenBadge(layout, reading);
  const badgeWidth = badge === undefined ? 0 : badge.width + TEXT_PADDING;
  const labelWidth =
    layout.measureText(label, BLOCK_FONT_SIZE) +
    2 * TEXT_PADDING +
    badgeWidth +
    nameWidth +
    plugRoom;
  const mouthLabels = Object.values(look?.text.mouths ?? {});
  const mouthWidth = widest(layout, mouthLabels, BLOCK_FONT_SIZE) + 2 * TEXT_PADDING;
  // Whole px keep the right edge and the slots on the pixel grid.
  return plugWidthOf(form) + Math.ceil(Math.max(MIN_BODY_WIDTH, labelWidth, mouthWidth));
}

// Each mouth grows with the stack inside it; with two or more, each has its own label row.
function layoutMouths(layout: Layout, { block, form, look }: Reading, place: Place): MouthColumn {
  const column: MouthColumn = { places: [], plan: [], width: 0, bottom: place.y };
  const armRight = plugWidthOf(form) + ARM_WIDTH;
  // The blocks in a Value's mouth are in a stack of their own, not in a slot.
  const innerPlace = { x: place.x + armRight, depth: place.depth + 1, isInSlot: false };
  for (const mouth of form.mouths) {
    const label = look?.text.mouths[mouth];
    const labelY = column.bottom;
    // A mouth below another always has its own row, so the bar between them has room for its corners.
    if (label !== undefined || column.places.length > 0) column.bottom += ROW_HEIGHT;
    const inner = layoutChain(layout, block.inside?.[mouth], { ...innerPlace, y: column.bottom });
    // An empty mouth keeps a minimum height, so there is a place to drop.
    const height = Math.max(ROW_HEIGHT, inner.height);
    column.places.push({ mouth, x: innerPlace.x, y: column.bottom, label, labelY });
    column.plan.push({ top: column.bottom, bottom: column.bottom + height });
    column.bottom += height;
    column.width = Math.max(column.width, armRight + inner.width);
  }
  return column;
}

// A foot closes the last mouth; Start and End end in a point.
function heightBelowMouths(form: BlockForm): number {
  const foot = form.mouths.length > 0 ? FOOT_HEIGHT : 0;
  const point = form.shape === 'start' || form.shape === 'end' ? END_POINT_DEPTH : 0;
  return foot + point;
}

type Measured = {
  bodyWidth: number;
  hidden: HiddenBadge | undefined;
  capHeight: number;
  size: Size;
  slots: SlotColumn;
  mouths: MouthColumn;
};

function makeBox(reading: Reading, place: Place, measured: Measured): BlockBox {
  const { bodyWidth, hidden, capHeight, size, slots, mouths } = measured;
  const plan = mouths.plan.map((space) => ({
    top: space.top - place.y,
    bottom: space.bottom - place.y,
  }));
  const shape = reading.form.shape;
  return {
    id: reading.id,
    x: place.x,
    y: place.y,
    ...size,
    bodyWidth,
    shape,
    depth: place.depth,
    label: reading.label,
    labelY: place.y + capHeight,
    look: reading.look,
    hidden,
    outline: drawOutline({
      shape,
      bodyWidth,
      height: size.height,
      sockets: slots.sockets,
      mouths: plan,
    }),
    slots: slots.boxes,
    mouths: mouths.places,
  };
}

// A plain value block is as wide as its value, and has no words of its own.
function measurePlainBlock(layout: Layout, reading: Reading, place: Place): Size {
  const slots = layoutPlainSlot(layout, reading, { left: place.x, top: place.y });
  const bodyWidth = slots.boxes[0]?.boxWidth ?? MIN_BODY_WIDTH;
  const size = { width: bodyWidth, height: ROW_HEIGHT };
  const mouths: MouthColumn = { places: [], plan: [], width: 0, bottom: place.y };
  const measured = { bodyWidth, hidden: undefined, capHeight: 0, size, slots, mouths };
  layout.boxes.push(makeBox({ ...reading, label: '' }, place, measured));
  return size;
}

function measureBlock(layout: Layout, id: BlockId, place: Place): Size {
  const reading = readBlock(layout, id, place.isInSlot);
  if (reading.form.isPlain) return measurePlainBlock(layout, reading, place);
  const bodyWidth = measureBody(layout, reading);
  const capHeight = reading.form.shape === 'start' ? START_CAP_HEIGHT : 0;
  const corner = {
    left: place.x + bodyWidth - PLUG_WIDTH,
    top: place.y + capHeight,
    blockTop: place.y,
  };
  const slots = layoutSlots(layout, reading, corner, (child, x, y) =>
    layoutBlock(layout, child, { x, y, depth: place.depth + 1, isInSlot: true }),
  );
  const mouthsTop = place.y + capHeight + Math.max(ROW_HEIGHT, slots.height);
  const mouths = layoutMouths(layout, reading, { ...place, y: mouthsTop });
  const size = {
    width: Math.max(bodyWidth, bodyWidth - PLUG_WIDTH + slots.width, mouths.width),
    height: mouths.bottom - place.y + heightBelowMouths(reading.form),
  };
  const hidden = placeHiddenBadge(layout, reading);
  layout.boxes.push(makeBox(reading, place, { bodyWidth, hidden, capHeight, size, slots, mouths }));
  return size;
}

// A saved piece is reused only if its block's data and every block it holds are unchanged.
function isStillGood(layout: Layout, saved: SavedPiece, data: string, isInSlot: boolean): boolean {
  return (
    saved.data === data &&
    saved.isInSlot === isInSlot &&
    saved.held.every((held) => findPiece(layout, held.id, held.isInSlot) === held.piece)
  );
}

function makePiece(layout: Layout, id: BlockId, isInSlot: boolean, data: string): SavedPiece {
  const inner: Layout = { ...layout, boxes: [], held: [] };
  const size = measureBlock(inner, id, { x: 0, y: 0, depth: 0, isInSlot });
  return { data, isInSlot, held: inner.held, piece: { ...size, boxes: inner.boxes } };
}

// Each block is measured once and kept as a piece; a changed block re-measures itself and its holders.
function findPiece(layout: Layout, id: BlockId, isInSlot: boolean): Piece {
  const found = layout.pieces.next.get(id);
  if (found?.isInSlot === isInSlot) return found.piece;
  // A collapsed block's badge counts the blocks it hides, so a change in there re-measures it.
  const data = `${JSON.stringify(layout.project.blocks[id])} ${countHiddenBlocks(layout.project, id)}`;
  const last = layout.pieces.last.get(id);
  const saved =
    last !== undefined && isStillGood(layout, last, data, isInSlot)
      ? last
      : makePiece(layout, id, isInSlot, data);
  layout.pieces.next.set(id, saved);
  return saved.piece;
}

function layoutBlock(layout: Layout, id: BlockId, place: Place): Size {
  const piece = findPiece(layout, id, place.isInSlot);
  layout.held.push({ id, isInSlot: place.isInSlot, piece });
  for (const box of piece.boxes) layout.boxes.push(moveBox(box, place));
  return { width: piece.width, height: piece.height };
}

function layoutChain(layout: Layout, first: BlockId | undefined, place: Place): Size {
  const size: Size = { width: 0, height: 0 };
  for (const id of listChain(layout.project, first)) {
    const block = layoutBlock(layout, id, { ...place, y: place.y + size.height });
    size.height += block.height;
    size.width = Math.max(size.width, block.width);
  }
  return size;
}

type PlacedPiece = { piece: Piece; place: Place };

// The stack's own chain of pieces and where each sits. Its boxes are made only if the stack changed.
function placeChain(layout: Layout, top: BlockId): { size: Size; placed: PlacedPiece[] } {
  const size: Size = { width: 0, height: 0 };
  const placed: PlacedPiece[] = [];
  for (const id of listChain(layout.project, top)) {
    const piece = findPiece(layout, id, false);
    placed.push({ piece, place: { x: 0, y: size.height, depth: 1, isInSlot: false } });
    size.height += piece.height;
    size.width = Math.max(size.width, piece.width);
  }
  return { size, placed };
}

/** Lays out one stack at 100%: blocks are laid out once, and zoom is only a CSS scale. Gives back `last` if nothing in the stack changed. */
export function layoutStack(
  parts: LayoutParts,
  stack: Stack,
  last: StackLayout | undefined,
): StackLayout {
  const layout: Layout = { ...parts, boxes: [], held: [] };
  const { size, placed } = placeChain(layout, stack.top);
  const pieces = placed.map((each) => each.piece);
  const isSamePlace = last?.x === stack.x && last.y === stack.y;
  if (last !== undefined && isSamePlace && isSamePieces(last.pieces, pieces)) return last;
  const boxes = placed.flatMap(({ piece, place }) => piece.boxes.map((box) => moveBox(box, place)));
  // Outer blocks first, so the blocks inside them are drawn on top.
  boxes.sort((first, second) => first.depth - second.depth);
  return { top: stack.top, x: stack.x, y: stack.y, ...size, boxes, pieces };
}
