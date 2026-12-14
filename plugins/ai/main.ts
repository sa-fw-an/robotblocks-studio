import { definePlugin } from '@rbs/plugin-api';
import debuggerBlock from './blocks/debugger';
import { watchFailures } from './run-failures';
import { DebuggerView } from './tools/debugger-view';

// A window opens at its smallest size, so this fits a question box, a button and a short answer.
const MIN_WIDTH = 360;
const MIN_HEIGHT = 360;

// Each tool asks the server's ai feature; the key stays on the server.
export default definePlugin({
  blocks: [debuggerBlock],
  tools: [
    {
      name: 'debugger',
      title: 'ai.tools.debugger',
      icon: 'help',
      view: DebuggerView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  start(api) {
    watchFailures(api);
  },
});
