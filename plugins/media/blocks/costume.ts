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
  // v3's avatar block: the turtle wears the picture, `size` stage units wide. No picture keeps its own look, as in v3.
  run(ctx, { size, picture }) {
    if (picture === '') return;
    const read = readPicture(picture);
    if (read === undefined) return ctx.fail('notAPicture');
    if (read.picture === '') return;
    const sprites = ctx.service<StageSpritesService>('stage.sprites');
    sprites.setCostume(ctx.now(), turtleSpriteId(ctx), { image: read.picture, size });
  },
});
