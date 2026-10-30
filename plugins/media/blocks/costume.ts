import { defineBlock } from '@rbs/plugin-api';
import type { StageService, StageSpritesService } from '../../stage/services';
import { readPicture } from '../media-state';
import { HOME, turtleSpriteId } from '../turtle-sprite';

export default defineBlock({
  name: 'costume',
  palette: 'media',
  shape: 'command',
  slots: {
    size: { type: 'number', default: 55, rules: { more: 0 } },
    picture: { type: 'anything', default: '' },
  },
  // The turtle wears the picture, `size` stage units wide. No picture keeps its own look.
  run(ctx, { size, picture }) {
    if (picture === '') return;
    const read = readPicture(picture);
    if (read === undefined) return ctx.fail('notAPicture');
    if (read.picture === '') return;
    const sprites = ctx.service<StageSpritesService>('stage.sprites');
    const id = turtleSpriteId(ctx);
    const costume = { image: read.picture, size };
    // A turtle shows only once it moves, so one that never moved is put at home to wear it.
    if (sprites.findSprite(id) === undefined) {
      ctx.service<StageService>('stage').showSprite(ctx.now(), id, { ...HOME, ...costume });
    }
    sprites.setCostume(ctx.now(), id, costume);
  },
});
