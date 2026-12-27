import { definePlugin } from '@rbs/plugin-api';
import { GrooveView } from './groove-view';

export default definePlugin({
  tools: [
    {
      name: 'groove',
      title: 'groove.title',
      icon: 'unevenTicks',
      description: 'groove.toolLine',
      group: 'tools.sound',
      color: 'music.rhythm',
      view: GrooveView,
      minWidth: 320,
      minHeight: 240,
    },
  ],
});
