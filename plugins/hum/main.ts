import { definePlugin } from '@rbs/plugin-api';
import { HumView } from './tools/hum-view';

export default definePlugin({
  tools: [
    {
      name: 'tune',
      title: 'hum.title',
      description: 'hum.toolLine',
      group: 'tools.make',
      color: 'music.pitch',
      icon: 'hum',
      view: HumView,
      minWidth: 340,
      minHeight: 360,
    },
  ],
});
