import { definePlugin } from '@rbs/plugin-api';
import pitchDrumMatrixBlock from './blocks/pitch-drum-matrix';
import { MatrixView } from './matrix-view';

export default definePlugin({
  blocks: [pitchDrumMatrixBlock],
  tools: [
    {
      name: 'matrix',
      title: 'pitch-drum-matrix.title',
      icon: 'grid',
      view: MatrixView,
      minWidth: 320,
      minHeight: 260,
    },
  ],
});
