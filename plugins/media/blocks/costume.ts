import { defineBlock } from '@rbs/plugin-api';
import type { StageSpritesService } from '../../stage/services';
import { readPicture } from '../media-state';
import { turtleSpriteId } from '../turtle-sprite';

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
    // With the turtle plugin off there is no turtle to dress.
    const id = turtleSpriteId(ctx);
    if (id === undefined) return;
    const sprites = ctx.service<StageSpritesService>('stage.sprites');
    sprites.setCostume(ctx.now(), id, { image: read.picture, size });
  },
});
