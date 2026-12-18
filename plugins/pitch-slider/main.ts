import { definePlugin } from '@rbs/plugin-api';
import pitchSliderBlock from './blocks/pitch-slider';
import { SliderView } from './slider-view';

export default definePlugin({
  blocks: [pitchSliderBlock],
  templates: [
    // The palette's pitch slider: hertz 392 inside.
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
      description: 'pitch-slider.toolDescription',
      group: 'tools.pitch',
      color: 'music.pitch',
      icon: 'slider',
      view: SliderView,
      minWidth: 320,
      minHeight: 540,
    },
  ],
});
