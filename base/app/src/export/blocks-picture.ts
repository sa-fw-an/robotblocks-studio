import {
  BLOCK_FONT_SIZE,
  onlyXmlSigns,
  PLUG_WIDTH,
  ROW_HEIGHT,
  TEXT_PADDING,
} from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import type { BlockEditor } from '../editor/block-editor';
import type { BlockBox, SlotBox, StackLayout } from '../editor/layout-types';
import { BADGE_FONT_SIZE, BADGE_PADDING, SLOT_NAME_FONT_SIZE } from '../editor/geometry';
import { shortText } from '../editor/slot-text';
import { readBlockFont } from '../editor/text-width';
import { isRightToLeft } from '../reading-direction';
import {
  BLOCK_TEXT_VARIABLE,
  blockColorVariables,
  PLACEHOLDER_TEXT_VARIABLE,
  uiColorVariable,
} from '../themes/theme';

/** Gives the colour a theme's CSS variable holds now, like `#D98A43` for `--block-logic-flow-fill`. */
export type FindColor = (variable: string) => string;

// Room around the blocks, so outlines and plugs are not cut off at the picture's edge.
const MARGIN = 16;
// A value box's words start after its plug, as the editor's CSS puts them (editor.css).
const VALUE_WORDS_START = 12;

// The editor shows a picture file as a thumbnail, whose box is too small for a name. An SVG file can't reach the
// project's pictures, so a small picture icon stands there: a frame, a sun and a hill, in a 24 by 24 square.
const PICTURE_ICON = 'M3 5h18v14H3zM8.5 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5-11 9';
const PICTURE_ICON_SIZE = 24;

function escapeXml(text: string): string {
  return onlyXmlSigns(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

type Words = { x: number; top: number; size: number; color: string; anchor: string };

// Words sit in the middle of their row, as the editor's line height puts them.
function wordsElement(text: string, words: Words): string {
  const y = words.top + ROW_HEIGHT / 2;
  return `<text x="${words.x}" y="${y}" font-size="${words.size}" fill="${words.color}" text-anchor="${words.anchor}" dominant-baseline="central">${escapeXml(text)}</text>`;
}

function pathElement(at: { x: number; y: number }, outline: string, fill: string, stroke: string) {
  return `<path transform="translate(${at.x} ${at.y})" d="${outline}" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>`;
}

// A placeholder block is grey, like in the editor.
function outlineColors(box: BlockBox, findColor: FindColor): { fill: string; stroke: string } {
  if (box.look === undefined) {
    return {
      fill: findColor(uiColorVariable('border')),
      stroke: findColor(uiColorVariable('muted')),
    };
  }
  const variables = blockColorVariables(box.look.colorName);
  return { fill: findColor(variables.fill), stroke: findColor(variables.stroke) };
}

function wordsColor(box: BlockBox, findColor: FindColor): string {
  return findColor(box.look === undefined ? PLACEHOLDER_TEXT_VARIABLE : BLOCK_TEXT_VARIABLE);
}

function pictureIcon(middle: number, top: number, color: string): string {
  const x = middle - PICTURE_ICON_SIZE / 2;
  const y = top + (ROW_HEIGHT - PICTURE_ICON_SIZE) / 2;
  return `<path transform="translate(${x} ${y})" d="${PICTURE_ICON}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
}

function valueBox(slot: SlotBox, stroke: string, findColor: FindColor): string[] {
  const middle = slot.x + VALUE_WORDS_START + (slot.boxWidth - VALUE_WORDS_START) / 2;
  const color = findColor(uiColorVariable('text'));
  const box = pathElement(slot, slot.boxOutline, findColor(uiColorVariable('panel')), stroke);
  if (slot.file?.shows === 'picture') return [box, pictureIcon(middle, slot.y, color)];
  const words = { x: middle, top: slot.y, size: BLOCK_FONT_SIZE, color, anchor: 'middle' };
  return [box, wordsElement(shortText(slot.fullText), words)];
}

function slotElements(box: BlockBox, stroke: string, findColor: FindColor): string[] {
  const color = wordsColor(box, findColor);
  const nameEnd = box.x + box.bodyWidth - PLUG_WIDTH - TEXT_PADDING;
  return box.slots.flatMap((slot) => {
    const name =
      slot.name === undefined
        ? []
        : [
            wordsElement(slot.name, {
              x: nameEnd,
              top: slot.y,
              size: SLOT_NAME_FONT_SIZE,
              color,
              anchor: 'end',
            }),
          ];
    return slot.plugged === undefined ? [...name, ...valueBox(slot, stroke, findColor)] : name;
  });
}

// A collapsed block's "…3" badge, as words just after its label.
function hiddenCountElements(box: BlockBox, color: string): string[] {
  if (box.hidden === undefined) return [];
  const x = box.x + box.hidden.left + BADGE_PADDING;
  return [
    wordsElement(box.hidden.words, {
      x,
      top: box.labelY,
      size: BADGE_FONT_SIZE,
      color,
      anchor: 'start',
    }),
  ];
}

// The same parts the editor draws for a block: outline, label, mouth labels and slots (block-parts.tsx).
function blockElements(box: BlockBox, findColor: FindColor): string[] {
  const { fill, stroke } = outlineColors(box, findColor);
  const color = wordsColor(box, findColor);
  const isValue = box.shape === 'value' || box.shape === 'yes-no';
  const labelLeft = box.x + (isValue ? PLUG_WIDTH : 0) + TEXT_PADDING;
  const words = { size: BLOCK_FONT_SIZE, color, anchor: 'start' };
  const mouthLabels = box.mouths.flatMap((mouth) =>
    mouth.label === undefined
      ? []
      : [wordsElement(mouth.label, { ...words, x: box.x + TEXT_PADDING, top: mouth.labelY })],
  );
  return [
    pathElement(box, box.outline, fill, stroke),
    wordsElement(box.label, { ...words, x: labelLeft, top: box.labelY }),
    ...mouthLabels,
    ...hiddenCountElements(box, color),
    ...slotElements(box, stroke, findColor),
  ];
}

function stackElement(stack: StackLayout, findColor: FindColor): string {
  const blocks = stack.boxes.flatMap((box) => blockElements(box, findColor));
  return `<g transform="translate(${stack.x} ${stack.y})">\n${blocks.join('\n')}\n</g>`;
}

// The smallest box that holds every stack, plus the margin.
function pictureBox(stacks: readonly StackLayout[]) {
  if (stacks.length === 0) {
    return { left: -MARGIN, top: -MARGIN, width: 2 * MARGIN, height: 2 * MARGIN };
  }
  const left = Math.min(...stacks.map((stack) => stack.x)) - MARGIN;
  const top = Math.min(...stacks.map((stack) => stack.y)) - MARGIN;
  const right = Math.max(...stacks.map((stack) => stack.x + stack.width)) + MARGIN;
  const bottom = Math.max(...stacks.map((stack) => stack.y + stack.height)) + MARGIN;
  return { left, top, width: right - left, height: bottom - top };
}

// Mirrors the blocks as the editor does, and turns each text back so it reads the right way round.
function mirrorBlocks(blocks: string): string {
  const turned = blocks.replaceAll(
    /<text x="([^"]*)"/g,
    (_tag, x: string) => `<text transform="scale(-1 1)" x="${-Number(x)}"`,
  );
  return `<g transform="scale(-1 1)" direction="rtl">\n${turned}\n</g>`;
}

/** Draws laid-out stacks as one SVG file: the same outlines, words and colours the editor shows, mirrored for a
 * language read right to left. */
export function drawBlocksPicture(
  stacks: readonly StackLayout[],
  findColor: FindColor,
  isMirrored: boolean,
  font: string,
): string {
  const box = pictureBox(stacks);
  const left = isMirrored ? -(box.left + box.width) : box.left;
  const opening = `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}" viewBox="${left} ${box.top} ${box.width} ${box.height}" font-family="${escapeXml(font)}">`;
  const blocks = stacks.map((stack) => stackElement(stack, findColor)).join('\n');
  return `${[opening, isMirrored ? mirrorBlocks(blocks) : blocks, '</svg>'].join('\n')}\n`;
}

// The window's look puts every theme variable on the page, so the picture has the colours on screen.
function readPageColor(variable: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
}

/** The project's blocks as the editor lays them out, drawn as an SVG file in the theme's colours. */
export function drawEditorBlocks(
  editor: Pick<BlockEditor, 'layoutsFor'>,
  project: Project,
): string {
  const isMirrored = isRightToLeft(document.documentElement);
  return drawBlocksPicture(editor.layoutsFor(project), readPageColor, isMirrored, readBlockFont());
}
