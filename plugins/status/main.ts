import { definePlugin } from '@rbs/plugin-api';
import statusBlock from './blocks/status';
import { StatusView } from './status-view';

// A window opens at its smallest size, so this fits a few columns of the table.
const MIN_WIDTH = 320;
const MIN_HEIGHT = 200;

export default definePlugin({
  blocks: [statusBlock],
  tools: [
    {
      name: 'table',
      title: 'status.title',
      icon: 'table',
      description: 'status.toolLine',
      group: 'tools.check',
      color: 'logic.boxes',
      view: StatusView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
});
