import type { CatalogEntry } from '@rbs/kernel';
import { defineBlock, definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { SoundService } from '../../../../plugins/sound/services';

const toneBlock = defineBlock({
  name: 'tone',
  palette: 'beep',
  shape: 'command',
  slots: {
    hz: { type: 'number', default: 440 },
    seconds: { type: 'number', default: 0.1 },
  },
  run(ctx, { hz, seconds }) {
    const sound = ctx.service<SoundService>('sound');
    const channel = `thread${ctx.thread.id}`;
    sound.play({
      channel,
      instrument: 'sound.sine',
      hz,
      at: ctx.now(),
      length: seconds,
      volume: 100,
    });
  },
});

/** A throwaway test plugin for the sound check page: one block that books a tone on time (12 §5). */
export const beepPlugin: CatalogEntry = {
  info: {
    name: 'beep',
    version: 1,
    api: PLUGIN_API_VERSION,
    title: 'beep.title',
    description: 'beep.description',
    needs: ['sound'],
  },
  load: () => Promise.resolve(definePlugin({ blocks: [toneBlock] })),
};
