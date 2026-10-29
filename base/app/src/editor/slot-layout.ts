import { isList } from '@rbs/plugin-api';
import type { BlockId, ProjectBlock, ProjectSlotValue, SlotDefinition } from '@rbs/plugin-api';
import { pluggedBlockId } from '@rbs/program';
import { isSlotHidden } from './block-form';
import type { BlockForm } from './block-form';
import {
  BLOCK_FONT_SIZE,
  MIN_VALUE_BOX_WIDTH,
  PLUG_WIDTH,
  ROW_HEIGHT,
  TEXT_PADDING,
} from './geometry';
import { drawOutline } from './outline';
import type { SocketKind } from './outline';
import { slotItems } from './project-places';
import { shortText, slotValueText } from './slot-text';
import type { LayoutParts, SlotBox } from './layout-types';

type SlotRow = {
  slot: string;
  index: number | undefined;
  definition: SlotDefinition;
  value: ProjectSlotValue;
};

/** The slots laid out down the right edge, and how much room they take. */
export type SlotColumn = {
  boxes: SlotBox[];
  sockets: { top: number; kind: SocketKind }[];
  width: number;
  height: number;
};

// Slots go down the right edge in definition order; a slot that grows has one row per item (04 §5.5, §9.1).
function listSlotRows(form: BlockForm, block: ProjectBlock): SlotRow[] {
  return Object.entries(form.slots).flatMap(([slot, definition]) => {
    if (isSlotHidden(definition, block.slots?.[slot])) return [];
    const saved = block.slots?.[slot] ?? definition.default;
    const items = slotItems(saved);
    return items.map((value, index) => ({
      slot,
      index: isList(saved) ? index : undefined,
      definition,
      value,
    }));
  });
}

function makeValueBox(
  parts: LayoutParts,
  row: SlotRow,
  isRound: boolean,
): Pick<SlotBox, 'fullText' | 'boxOutline' | 'boxWidth'> {
  const fullText = slotValueText(
    row.value,
    row.definition.type,
    parts.findSlotType,
    parts.findText,
  );
  const textWidth = parts.measureText(shortText(fullText), BLOCK_FONT_SIZE);
  const boxWidth =
    PLUG_WIDTH + Math.ceil(Math.max(MIN_VALUE_BOX_WIDTH, textWidth + 2 * TEXT_PADDING));
  const shape = isRound ? 'yes-no' : 'value';
  const boxOutline = drawOutline({
    shape,
    bodyWidth: boxWidth,
    height: ROW_HEIGHT,
    sockets: [],
    mouths: [],
  });
  return { fullText, boxOutline, boxWidth };
}

/** Lays out every slot of a block, starting at `left`, `top` in its stack. Plugged blocks are laid out by `placePlugged`. */
export function layoutSlots(
  parts: LayoutParts,
  { form, block }: { form: BlockForm; block: ProjectBlock },
  corner: { left: number; top: number; blockTop: number },
  placePlugged: (id: BlockId, x: number, y: number) => { width: number; height: number },
): SlotColumn {
  const rows = listSlotRows(form, block);
  const column: SlotColumn = { boxes: [], sockets: [], width: 0, height: 0 };
  for (const row of rows) {
    const y = corner.top + column.height;
    const isRound = row.definition.type === 'yes-no';
    const plugged = pluggedBlockId(row.value);
    const size = plugged === undefined ? undefined : placePlugged(plugged, corner.left, y);
    const box =
      plugged === undefined
        ? makeValueBox(parts, row, isRound)
        : { fullText: '', boxOutline: '', boxWidth: 0 };
    const name = rows.length >= 2 ? parts.findText(`${block.name}.slots.${row.slot}`) : undefined;
    column.boxes.push({
      slot: row.slot,
      index: row.index,
      x: corner.left,
      y,
      name,
      plugged,
      ...box,
      isWholeBlock: false,
    });
    column.sockets.push({ top: y - corner.blockTop, kind: isRound ? 'round' : 'plain' });
    column.width = Math.max(column.width, size?.width ?? box.boxWidth);
    column.height += Math.max(ROW_HEIGHT, size?.height ?? 0);
  }
  return column;
}

/** Lays out a plain value block's one slot at `corner`: the block is just its value, with no socket (04 §4.4). */
export function layoutPlainSlot(
  parts: LayoutParts,
  { form, block }: { form: BlockForm; block: ProjectBlock },
  corner: { left: number; top: number },
): SlotColumn {
  const [row] = listSlotRows(form, block);
  if (row === undefined) throw new Error(`The plain value block ${block.name} has no slot`);
  const { fullText, boxWidth } = makeValueBox(parts, row, row.definition.type === 'yes-no');
  const box: SlotBox = {
    slot: row.slot,
    index: row.index,
    x: corner.left,
    y: corner.top,
    name: undefined,
    plugged: undefined,
    fullText,
    boxOutline: '',
    boxWidth,
    isWholeBlock: true,
  };
  return { boxes: [box], sockets: [], width: 0, height: ROW_HEIGHT };
}
