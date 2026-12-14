import { definePlugin } from '@rbs/plugin-api';
import { CodeView } from './tools/code-view';
import { countProjectChange } from './tools/use-code-lines';

// Wide enough for a few levels of indented code; long lines scroll inside the window.
const MIN_WIDTH = 420;
const MIN_HEIGHT = 320;

export default definePlugin({
  tools: [
    {
      name: 'code',
      title: 'code.title',
      icon: 'code',
      view: CodeView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  start(api) {
    api.messages.on('program.changed', countProjectChange);
    api.messages.on('program.opened', countProjectChange);
  },
});
