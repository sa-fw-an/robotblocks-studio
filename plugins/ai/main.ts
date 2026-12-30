import { definePlugin } from '@rbs/plugin-api';
import debuggerBlock from './blocks/debugger';
import reflectionBlock from './blocks/reflection';
import tuneMakerBlock from './blocks/tune-maker';
import { watchFailures } from './run-failures';
import { AskView } from './tools/ask-view';

// Ask opens docked as a column beside the blocks; this fits the mode chips, a few messages and the box to write in.
const MIN_WIDTH = 340;
const MIN_HEIGHT = 480;
// Just before Help (850).
const ASK_ORDER = 830;

// Ask asks the server's ai feature; the key stays on the server.
export default definePlugin({
  privacy: 'ai.privacy',
  blocks: [debuggerBlock, tuneMakerBlock, reflectionBlock],
  tools: [
    {
      name: 'ask',
      title: 'ai.tools.ask',
      description: 'ai.tools.askLine',
      icon: 'chat',
      view: AskView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
      opensDocked: true,
    },
  ],
  pieces: [
    {
      name: 'ask',
      space: 'toolbar.end',
      order: ASK_ORDER,
      label: 'ai.tools.askButton',
      icon: 'chat',
      act: (api) => {
        api.tools.open('ask');
      },
    },
  ],
  start(api) {
    watchFailures(api);
  },
});
