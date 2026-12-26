import { definePlugin } from '@rbs/plugin-api';
import { MixerView } from './mixer-view';

export default definePlugin({
  tools: [
    {
      name: 'mixer',
      title: 'mixer.title',
      icon: 'sliderRows',
      description: 'mixer.toolLine',
      group: 'tools.sound',
      color: 'music.volume',
      view: MixerView,
      minWidth: 320,
      minHeight: 240,
    },
  ],
});
