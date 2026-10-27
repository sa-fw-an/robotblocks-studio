import { definePlugin } from '@rbs/plugin-api';
import meterBlock from './blocks/meter';
import { MeterView } from './meter-view';

export default definePlugin({
  blocks: [meterBlock],
  tools: [
    {
      name: 'meter',
      title: 'meter-tool.title',
      icon: 'stairs',
      view: MeterView,
      minWidth: 320,
      minHeight: 260,
    },
  ],
});
