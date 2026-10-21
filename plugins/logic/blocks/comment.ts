import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'comment',
  palette: 'extras',
  shape: 'command',
  slots: { text: { type: 'text', default: '' } },
});
