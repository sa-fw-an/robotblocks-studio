import { definePlugin } from '@rbs/plugin-api';
import modeWheelBlock from './blocks/mode-wheel';
import { ModeWheelView } from './mode-wheel-view';

export default definePlugin({
  blocks: [modeWheelBlock],
  templates: [
    // v3's mode macro (WidgetBlocks.js `modewidget`): set key C major inside.
    {
      name: 'mode-wheel',
      palette: 'tools.tools',
      block: { name: 'mode-wheel.mode-wheel', inside: { do: [{ name: 'music.set-key' }] } },
      insteadOf: 'mode-wheel.mode-wheel',
    },
  ],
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
