import { defineBlock, fractionToNumber, isFraction } from '@rbs/plugin-api';
import type { BlockCtx, Value } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import { TEXT_COLOR } from '../colors';
import { readPicture } from '../media-state';
import memory from '../memory';
import { drivenStack, findTurtle } from '../turtle-sprite';

const TEXT_FONT = 'sans-serif';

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

// Fixed words for yes and no, as the engine reads them into text slots.
// A fraction shows as a decimal, as every shown number does.
function toShownText(value: Value): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  return isFraction(value) ? String(fractionToNumber(value)) : '';
}

// Text is drawn into the picture at the turtle, like `write`, owned by its stack, so that turtle's `clear` takes it away.
function showText(ctx: BlockCtx, text: string, size: number): void {
  if (text === '') return;
  const turtle = findTurtle(ctx);
  const pen = { color: TEXT_COLOR, translucency: 0, size: 1 };
  const owner = drivenStack(ctx);
  const drawing = { kind: 'text', text, size, font: TEXT_FONT, pen, owner, ...turtle } as const;
  ctx.service<StageService>('stage').draw(ctx.now(), drawing);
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
    if (picture === undefined) showText(ctx, toShownText(what), size);
    else if (picture.picture !== '') showPicture(ctx, picture.picture, size);
  },
});
