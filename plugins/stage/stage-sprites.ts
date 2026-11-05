import type { PluginApi } from '@rbs/plugin-api';
import type { StageSpritesService } from './services';
import { bookedSprites, findStage, makeBook } from './stage-booking';
import { setCostume, startEffect } from './stage-picture';

/** Gives the `stage.sprites` service, for plugins that dress or follow sprites they didn't book (11 §6.3). Call it in `start`, after `startStage`. */
export function startSprites(api: PluginApi): void {
  const stage = findStage(api);
  const book = makeBook(api);
  const service: StageSpritesService = {
    setCostume: (at, id, costume) => {
      book(at, ['stage.costume', { id, costume: costume ?? null }], () => {
        setCostume(stage.picture, id, costume, at);
      });
    },
    playEffect: (at, id, effect) => {
      book(at, ['stage.effect', { id, effect }], () => {
        startEffect(stage.picture, id, effect, at);
      });
    },
    findSprite: (id) => bookedSprites(api, stage).get(id),
  };
  api.services.provide('stage.sprites', service);
}
