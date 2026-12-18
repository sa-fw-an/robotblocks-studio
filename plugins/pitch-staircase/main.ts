import { definePlugin } from '@rbs/plugin-api';
import pitchStaircaseBlock from './blocks/pitch-staircase';
import { StaircaseView } from './staircase-view';

export default definePlugin({
  blocks: [pitchStaircaseBlock],
  templates: [
    // The palette's pitch staircase: sol 3 inside.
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
      description: 'pitch-staircase.toolDescription',
      group: 'tools.pitch',
      color: 'music.pitch',
      icon: 'stairs',
      view: StaircaseView,
      minWidth: 480,
      minHeight: 440,
    },
  ],
});
