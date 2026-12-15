import { definePlugin } from '@rbs/plugin-api';
import debuggerBlock from './blocks/debugger';
import reflectionBlock from './blocks/reflection';
import tuneMakerBlock from './blocks/tune-maker';
import { watchFailures } from './run-failures';
import { DebuggerView } from './tools/debugger-view';
import { ReflectionView } from './tools/reflection-view';
import { TuneView } from './tools/tune-view';

// A window opens at its smallest size, so this fits the toolbar, a few messages and the box to write in.
const MIN_WIDTH = 400;
const MIN_HEIGHT = 520;

// Each tool asks the server's ai feature; the key stays on the server.
export default definePlugin({
  blocks: [debuggerBlock, tuneMakerBlock, reflectionBlock],
  tools: [
    {
      name: 'debugger',
      title: 'ai.tools.debugger',
      icon: 'help',
      view: DebuggerView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
    {
      name: 'tune-maker',
      title: 'ai.tools.tune-maker',
      icon: 'sparkle',
      view: TuneView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
    {
      name: 'reflection',
      title: 'ai.tools.reflection',
      icon: 'book',
      view: ReflectionView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  start(api) {
    watchFailures(api);
  },
});
