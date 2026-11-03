import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { noteProjectChanged } from './project-revision';
import { forgetAddedDesigns, registerDesigns } from './register-designs';
import { TIMBRE_BLOCKS } from './timbre-blocks';
import { TimbreTool } from './tools/timbre-tool';
import { adjustIncoming } from './incoming';

// Every change can rename or redesign a timbre, so `set instrument` always finds what the blocks say.
function followProject(api: PluginApi): void {
  registerDesigns(api);
  noteProjectChanged();
}

export default definePlugin({
  blocks: Object.values(TIMBRE_BLOCKS),
  adjustIncoming,
  tools: [
    {
      name: 'timbre',
      title: 'timbre.tool.title',
      icon: 'wave',
      view: TimbreTool,
      minWidth: 360,
      minHeight: 320,
    },
  ],
  // The project can't be read while the base starts, so instruments are added on the first change or run.
  start(api) {
    forgetAddedDesigns();
    api.messages.on('program.changed', () => {
      followProject(api);
    });
    api.messages.on('program.opened', () => {
      followProject(api);
    });
  },
  run: {
    // Each timbre's instrument is ready before run time 0, like any instrument the project names (07 §10.1).
    async prepare(api) {
      const instruments = registerDesigns(api);
      await api.services.get<SoundService>('sound').load(instruments);
    },
  },
});
