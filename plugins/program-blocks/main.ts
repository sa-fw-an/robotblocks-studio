import { definePlugin } from '@rbs/plugin-api';
import makeBlockBlock from './blocks/make-block';
import connectBlockBlock from './blocks/connect-block';
import runBlockBlock from './blocks/run-block';
import moveBlockBlock from './blocks/move-block';
import deleteBlockBlock from './blocks/delete-block';
import colors from './colors';

export default definePlugin({
  blocks: [makeBlockBlock, connectBlockBlock, runBlockBlock, moveBlockBlock, deleteBlockBlock],
  palettes: [{ name: 'program', color: 'program', icon: 'blocks', area: 'number' }],
  colors,
});
