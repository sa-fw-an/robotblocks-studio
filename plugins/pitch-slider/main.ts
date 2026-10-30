import { definePlugin } from '@rbs/plugin-api';
import pitchSliderBlock from './blocks/pitch-slider';
import { SliderView } from './slider-view';

export default definePlugin({
  blocks: [pitchSliderBlock],
  templates: [
    // v3's pitch slider macro (WidgetBlocks.js `pitchslider`): hertz 392 inside.
    {
      name: 'pitch-slider',
      palette: 'tools.tools',
      block: {
        name: 'pitch-slider.pitch-slider',
        inside: { do: [{ name: 'music.hertz', slots: { hz: 392 } }] },
      },
      insteadOf: 'pitch-slider.pitch-slider',
    },
  ],
  tools: [
    {
      name: 'slider',
      title: 'pitch-slider.title',
      icon: 'slider',
      view: SliderView,
      minWidth: 320,
      minHeight: 540,
    },
  ],
});
