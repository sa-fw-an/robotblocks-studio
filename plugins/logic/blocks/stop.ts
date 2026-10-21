import { defineBlock } from '@rbs/plugin-api';
import { BREAK } from '../signals';

export default defineBlock({
  name: 'stop',
  palette: 'flow',
  shape: 'end',
  run: () => BREAK,
});
