import { definePlugin } from '@rbs/plugin-api';
import pitchStaircaseBlock from './blocks/pitch-staircase';
import { StaircaseView } from './staircase-view';

export default definePlugin({
  blocks: [pitchStaircaseBlock],
  templates: [
    // v3's pitch staircase macro (WidgetBlocks.js `pitchstaircase`): sol 3 inside.
    {
      name: 'pitch-staircase',
      palette: 'tools.tools',
      block: {
        name: 'pitch-staircase.pitch-staircase',
        inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 3 } } }] },
      },
      insteadOf: 'pitch-staircase.pitch-staircase',
    },
  ],
  tools: [
    {
      name: 'staircase',
      title: 'pitch-staircase.title',
      icon: 'stairs',
      view: StaircaseView,
      minWidth: 360,
      minHeight: 320,
    },
  ],
});
