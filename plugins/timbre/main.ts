import { definePlugin } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { forgetAddedDesigns, registerDesigns, registerWorkedOutDesigns } from './register-designs';
import { STARTING_NOTES } from './starting-notes';
import { TIMBRE_BLOCKS } from './timbre-blocks';
import { TimbreTool } from './tools/timbre-tool';
import { adjustIncoming, followNewNames } from './incoming';
import { upgrades } from './upgrades';

// The note alone, then its second and third harmonics, each softer.
const SOFTER_AND_SOFTER = [1, 0.2, 0.01];

export default definePlugin({
  blocks: Object.values(TIMBRE_BLOCKS),
  templates: [
    {
      name: 'timbre',
      palette: 'tools.tools',
      block: { name: 'timbre.timbre', inside: { do: STARTING_NOTES } },
      insteadOf: 'timbre.timbre',
    },
    {
      name: 'weighted-partials',
      palette: 'music.tone',
      block: {
        name: 'timbre.weighted-partials',
        inside: {
          do: SOFTER_AND_SOFTER.map((weight) => ({ name: 'timbre.partial', slots: { weight } })),
        },
      },
      insteadOf: 'timbre.weighted-partials',
    },
  ],
  adjustIncoming,
  addToStep: followNewNames,
  upgrades,
  tools: [
    {
      name: 'timbre',
      title: 'timbre.tool.title',
      icon: 'faders',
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
        void registerWorkedOutDesigns(api);
      });
    }
  },
  run: {
    // Each timbre's instrument is ready before run time 0, like any instrument the project names.
    // Working out plugged blocks is a headless run itself, so a headless run uses what they last gave.
    async prepare(api, run) {
      const instruments = run.isHeadless
        ? registerDesigns(api)
        : await registerWorkedOutDesigns(api);
      await api.services.get<SoundService>('sound').load(instruments);
    },
  },
});
