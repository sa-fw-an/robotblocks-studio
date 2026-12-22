import { definePlugin } from '@rbs/plugin-api';
import oscilloscopeBlock from './blocks/oscilloscope';
import { OscilloscopeView } from './oscilloscope-view';

export default definePlugin({
  blocks: [oscilloscopeBlock],
  tools: [
    {
      name: 'scope',
      title: 'oscilloscope.title',
      icon: 'scope',
      description: 'oscilloscope.toolLine',
      group: 'tools.sound',
      color: 'music.tone',
      view: OscilloscopeView,
      minWidth: 320,
      minHeight: 240,
    },
  ],
});
