import { definePlugin } from '@rbs/plugin-api';
import tempoBlock from './blocks/tempo';
import { TempoView } from './tempo-view';

export default definePlugin({
  blocks: [tempoBlock],
  templates: [
    // The palette's tempo tool: master tempo 90 at 1/4 inside.
    {
      name: 'tempo',
      palette: 'tools.tools',
      block: { name: 'tempo-tool.tempo', inside: { do: [{ name: 'music.master-tempo' }] } },
      insteadOf: 'tempo-tool.tempo',
    },
  ],
  tools: [
    {
      name: 'tempo',
      title: 'tempo-tool.title',
      icon: 'dial',
      description: 'tempo-tool.toolLine',
      group: 'tools.time',
      color: 'music.rhythm',
      view: TempoView,
      minWidth: 320,
      minHeight: 240,
    },
  ],
});
