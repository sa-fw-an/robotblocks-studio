import {
  BLOCK_FONT_SIZE,
  drawOutline,
  isList,
  MIN_VALUE_BOX_WIDTH,
  PLUG_WIDTH,
  ROW_HEIGHT,
  TEXT_PADDING,
} from '@rbs/plugin-api';
import type {
  BlockId,
  ProjectBlock,
  ProjectSlotValue,
  SlotDefinition,
  SocketKind,
} from '@rbs/plugin-api';
import { pluggedBlockId } from '@rbs/plugin-api';
import { isSlotHidden } from './block-form';
import type { BlockForm } from './block-form';
import { chosenAsset, fileFaceWidth, findFileFace, wantedFileWords } from './file-face';
import { slotItems } from './project-places';
import { choiceWords, shortText, slotValueText } from './slot-text';
import type { LayoutParts, SlotBox } from './layout-types';

type SlotRow = {
  blockName: string;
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

// Slots go down the right edge in definition order; a slot that grows has one row per item.
function listSlotRows(form: BlockForm, block: ProjectBlock): SlotRow[] {
  return Object.entries(form.slots).flatMap(([slot, definition]) => {
    if (isSlotHidden(definition, block.slots?.[slot])) return [];
    // An empty slot is saved as null, so only a slot with no saved value shows its default.
    const saved = block.slots?.[slot] === undefined ? definition.default : block.slots[slot];
    const items = slotItems(saved);
    return items.map((value, index) => ({
      blockName: block.name,
      slot,
      index: isList(saved) ? index : undefined,
      definition,
      value,
    }));
  });
}

type BoxContent = Pick<SlotBox, 'fullText' | 'file'> & { width: number };

// A file slot shows what it wants while empty, or the chosen file's thumbnail or name.
function fileContent(parts: LayoutParts, row: SlotRow): BoxContent {
  const file = findFileFace(parts.project, row.definition, row.value);
  const asset = chosenAsset(parts.project, row.value);
  const fullText = asset?.name ?? wantedFileWords(row.definition, parts.findText);
  // A thumbnail stands in for the picture's name; the name is still its tip and its spoken name.
  const words = file.shows === 'picture' ? '' : shortText(fullText);
  const width = fileFaceWidth(file) + parts.measureText(words, BLOCK_FONT_SIZE);
  return { fullText, file, width };
}

function wordsOfValue(parts: LayoutParts, { blockName, definition, value }: SlotRow): string {
  const asset = chosenAsset(parts.project, value);
  if (asset !== undefined) return asset.name;
  if (definition.type === 'dropdown' && typeof value === 'string')
    return choiceWords(parts.findText, blockName, value);
  return slotValueText(value, definition.type, parts.findSlotType, parts.findText);
}

function valueContent(parts: LayoutParts, row: SlotRow): BoxContent {
  if (row.definition.type === 'file') return fileContent(parts, row);
  // With its plugin off, a file slot is not known as one, so a file is found by the value itself.
  const fullText = wordsOfValue(parts, row);
  const width = parts.measureText(shortText(fullText), BLOCK_FONT_SIZE);
  return { fullText, file: undefined, width };
}

function makeValueBox(
  parts: LayoutParts,
  row: SlotRow,
  isRound: boolean,
): Pick<SlotBox, 'fullText' | 'file' | 'boxOutline' | 'boxWidth' | 'isEmpty'> {
  const { fullText, file, width } = valueContent(parts, row);
  const boxWidth = PLUG_WIDTH + Math.ceil(Math.max(MIN_VALUE_BOX_WIDTH, width + 2 * TEXT_PADDING));
  const shape = isRound ? 'yes-no' : 'value';
  const boxOutline = drawOutline({
    shape,
    bodyWidth: boxWidth,
    height: ROW_HEIGHT,
    sockets: [],
    mouths: [],
  });
  return { fullText, file, boxOutline, boxWidth, isEmpty: row.value === null };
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
        : { fullText: '', file: undefined, boxOutline: '', boxWidth: 0, isEmpty: false };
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

/** Lays out a plain value block's one slot at `corner`: the block is just its value, with no socket. */
export function layoutPlainSlot(
  parts: LayoutParts,
  { form, block }: { form: BlockForm; block: ProjectBlock },
  corner: { left: number; top: number },
): SlotColumn {
  const [row] = listSlotRows(form, block);
  if (row === undefined) throw new Error(`The plain value block ${block.name} has no slot`);
  const { fullText, file, boxWidth, isEmpty } = makeValueBox(
    parts,
    row,
    row.definition.type === 'yes-no',
  );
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
    file,
    isEmpty,
    isWholeBlock: true,
  };
  return { boxes: [box], sockets: [], width: 0, height: ROW_HEIGHT };
}
