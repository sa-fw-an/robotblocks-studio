import { definePlugin } from '@rbs/plugin-api';
import meterBlock from './blocks/meter';
import { MeterView } from './meter-view';

export default definePlugin({
  blocks: [meterBlock],
  templates: [
    // The palette's meter tool: a 4/4 meter inside.
    {
      name: 'meter',
      palette: 'tools.tools',
      block: { name: 'meter-tool.meter', inside: { do: [{ name: 'music.set-meter' }] } },
      insteadOf: 'meter-tool.meter',
    },
  ],
  tools: [
    {
      name: 'meter',
      title: 'meter-tool.title',
      icon: 'dividedCircle',
      description: 'meter-tool.toolLine',
      group: 'tools.time',
      color: 'music.meter',
      view: MeterView,
      minWidth: 320,
      minHeight: 260,
    },
  ],
});
