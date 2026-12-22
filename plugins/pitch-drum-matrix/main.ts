import { definePlugin } from '@rbs/plugin-api';
import pitchDrumMatrixBlock from './blocks/pitch-drum-matrix';
import { MatrixView } from './matrix-view';

export default definePlugin({
  blocks: [pitchDrumMatrixBlock],
  templates: [
    // The palette's pitch-drum matrix: three pitches and three drums.
    {
      name: 'pitch-drum-matrix',
      palette: 'tools.tools',
      block: {
        name: 'pitch-drum-matrix.pitch-drum-matrix',
        inside: {
          do: [
            { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
            { name: 'music.pitch', slots: { pitch: { name: 'mi', octave: 4 } } },
            { name: 'music.pitch', slots: { pitch: { name: 're', octave: 4 } } },
            { name: 'drums.play-drum', slots: { drum: 'kick' } },
            { name: 'drums.play-drum', slots: { drum: 'snare' } },
            { name: 'drums.play-drum', slots: { drum: 'ride-bell' } },
          ],
        },
      },
      insteadOf: 'pitch-drum-matrix.pitch-drum-matrix',
    },
  ],
  tools: [
    {
      name: 'matrix',
      title: 'pitch-drum-matrix.title',
      description: 'pitch-drum-matrix.toolDescription',
      group: 'tools.make',
      color: 'drums.drum',
      icon: 'crossings',
      view: MatrixView,
      minWidth: 320,
      minHeight: 260,
    },
  ],
});
