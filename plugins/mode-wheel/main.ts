import { definePlugin } from '@rbs/plugin-api';
import modeWheelBlock from './blocks/mode-wheel';
import { ModeWheelView } from './mode-wheel-view';

export default definePlugin({
  blocks: [modeWheelBlock],
  tools: [
    {
      name: 'wheel',
      title: 'mode-wheel.title',
      icon: 'wheel',
      view: ModeWheelView,
      minWidth: 320,
      minHeight: 480,
    },
  ],
});
