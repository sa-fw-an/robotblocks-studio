import { definePlugin } from '@rbs/plugin-api';
import pitchDrumMatrixBlock from './blocks/pitch-drum-matrix';
import { DEFAULT_DRUMS, DEFAULT_PITCHES } from './matrix-model';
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
            ...DEFAULT_PITCHES.map((pitch) => ({ name: 'music.pitch', slots: { pitch } })),
            ...DEFAULT_DRUMS.map((drum) => ({ name: 'drums.play-drum', slots: { drum } })),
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
