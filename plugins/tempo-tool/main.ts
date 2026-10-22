import { definePlugin } from '@rbs/plugin-api';
import tempoBlock from './blocks/tempo';
import { TempoView } from './tempo-view';

export default definePlugin({
  blocks: [tempoBlock],
  tools: [
    {
      name: 'tempo',
      title: 'tempo-tool.title',
      icon: 'dial',
      view: TempoView,
      minWidth: 320,
      minHeight: 240,
    },
  ],
});
