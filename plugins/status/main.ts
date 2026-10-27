import { definePlugin } from '@rbs/plugin-api';
import statusBlock from './blocks/status';
import { StatusView } from './status-view';

export default definePlugin({
  blocks: [statusBlock],
  tools: [
    {
      name: 'table',
      title: 'status.title',
      icon: 'table',
      view: StatusView,
      minWidth: 320,
      minHeight: 200,
    },
  ],
});
