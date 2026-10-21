import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'start',
  palette: 'action',
  shape: 'start',
  slots: { name: { type: 'text', default: '' } },
  trigger: 'play',
});
