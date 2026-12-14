import { defineBlock, fractionToNumber, isFraction } from '@rbs/plugin-api';
import type { BlockCtx, Value } from '@rbs/plugin-api';
import type { LogicService } from '../../logic/services';
import type { StagePen, StageService } from '../../stage/services';
import type { TurtleService } from '../../turtle/services';
import { TEXT_COLOR } from '../colors';
import { readPicture } from '../media-state';
import memory from '../memory';
import { drivenStack, findTurtle } from '../turtle-sprite';

const TEXT_FONT = 'sans-serif';
const DEGREES_TO_RADIANS = Math.PI / 180;

// Each picture is its own sprite, remembered by the turtle that showed it, for `clear-media`.
function showPicture(ctx: BlockCtx, picture: string, size: number): void {
  const shared = ctx.sharedMemory(memory);
  shared.shownCount += 1;
  const id = `media.${ctx.thread.home}.${String(shared.shownCount)}`;
  shared.shown[ctx.thread.home] = [...(shared.shown[ctx.thread.home] ?? []), id];
  const turtle = findTurtle(ctx);
  ctx.service<StageService>('stage').showSprite(ctx.now(), id, {
    image: picture,
    size,
    layer: 'scene',
    ...turtle,
  });
}

// Fixed words for yes and no, as the engine reads them into text slots. Another plugin's value,
// like a pitch, is written as print shows it; with logic off, a fraction still shows as a decimal.
function toShownText(ctx: BlockCtx, value: Value): string {
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value !== 'object') return String(value);
  const logic = ctx.service<LogicService | undefined>('logic');
  if (logic !== undefined) return logic.printedText(ctx, value);
  return isFraction(value) ? String(fractionToNumber(value)) : '';
}

// Like `write`: the turtle's pen colour and font, or black sans-serif with the turtle plugin off.
function writingOf(ctx: BlockCtx): { pen: StagePen; font: string } {
  const pen = { color: TEXT_COLOR, translucency: 0, size: 1 };
  return ctx.service<TurtleService | undefined>('turtle')?.writing(ctx) ?? { pen, font: TEXT_FONT };
}

// Text is drawn into the picture at the turtle, like `write`, owned by its stack, so that turtle's `clear` takes it away.
// Each line sits one size below the one before, turned with the turtle.
function showText(ctx: BlockCtx, text: string, size: number): void {
  if (text === '') return;
  const { at, heading } = findTurtle(ctx);
  const { pen, font } = writingOf(ctx);
  const turn = heading * DEGREES_TO_RADIANS;
  text.split('\n').forEach((line, index) => {
    const lineAt = {
      x: at.x - Math.sin(turn) * size * index,
      y: at.y - Math.cos(turn) * size * index,
    };
    const owner = drivenStack(ctx);
    const drawing = {
      kind: 'text',
      text: line,
      size,
      font,
      pen,
      at: lineAt,
      heading,
      owner,
    } as const;
    // Inside a note the turtle gets to its place across the note, so the words wait for it.
    const isKept = ctx.service<TurtleService | undefined>('turtle')?.drawAfterMoves(ctx, drawing);
    if (isKept !== true) ctx.service<StageService>('stage').draw(ctx.now(), drawing);
  });
}

export default defineBlock({
  name: 'show',
  palette: 'media',
  shape: 'command',
  slots: {
    size: { type: 'number', default: 24, rules: { more: 0 } },
    what: { type: 'anything', default: '' },
  },
  // A picture at the turtle, `size` stage units wide, or text `size` units tall.
  run(ctx, { size, what }) {
    const picture = readPicture(what);
    if (picture === undefined) showText(ctx, toShownText(ctx, what), size);
    else if (picture.picture !== '') showPicture(ctx, picture.picture, size);
  },
});
