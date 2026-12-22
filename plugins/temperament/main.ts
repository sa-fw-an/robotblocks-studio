import { definePlugin } from '@rbs/plugin-api';
import temperamentBlock from './blocks/temperament';
import { TemperamentView } from './temperament-view';

export default definePlugin({
  blocks: [temperamentBlock],
  templates: [
    // The temperament block with equal temperament from C4 inside, as our tool reads it.
    {
      name: 'temperament',
      palette: 'tools.tools',
      block: {
        name: 'temperament.temperament',
        inside: { do: [{ name: 'music.set-temperament' }] },
      },
      insteadOf: 'temperament.temperament',
    },
  ],
  tools: [
    {
      name: 'tuning',
      title: 'temperament.title',
      description: 'temperament.toolDescription',
      group: 'tools.pitch',
      color: 'music.tone',
      icon: 'tuningFork',
      view: TemperamentView,
      minWidth: 320,
      minHeight: 420,
    },
  ],
});
