import { definePlugin } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { forgetAddedDesigns, registerDesigns } from './register-designs';
import { TIMBRE_BLOCKS } from './timbre-blocks';
import { TimbreTool } from './tools/timbre-tool';
import { adjustIncoming } from './incoming';
import { upgrades } from './upgrades';

export default definePlugin({
  blocks: Object.values(TIMBRE_BLOCKS),
  adjustIncoming,
  upgrades,
  tools: [
    {
      name: 'timbre',
      title: 'timbre.tool.title',
      icon: 'wave',
      description: 'timbre.tool.line',
      group: 'tools.sound',
      color: 'music.tone',
      view: TimbreTool,
      minWidth: 360,
      minHeight: 320,
    },
  ],
  // The project can't be read while the base starts, so instruments are added on the first change or run.
  start(api) {
    forgetAddedDesigns();
    // Every change can rename or redesign a timbre, so `set instrument` always finds what the blocks say.
    for (const message of ['program.opened', 'program.changed']) {
      api.messages.on(message, () => {
        registerDesigns(api);
      });
    }
  },
  run: {
    // Each timbre's instrument is ready before run time 0, like any instrument the project names.
    async prepare(api) {
      const instruments = registerDesigns(api);
      await api.services.get<SoundService>('sound').load(instruments);
    },
  },
});
