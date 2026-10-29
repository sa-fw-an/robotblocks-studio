import { definePlugin } from '@rbs/plugin-api';
import meterBlock from './blocks/meter';
import { MeterView } from './meter-view';

export default definePlugin({
  blocks: [meterBlock],
  templates: [
    // v3's meter macro (WidgetBlocks.js `meterwidget`): a 4/4 meter inside.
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
      icon: 'metronome',
      view: MeterView,
      minWidth: 320,
      minHeight: 260,
    },
  ],
});
