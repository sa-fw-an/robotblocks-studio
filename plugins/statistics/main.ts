import { definePlugin } from '@rbs/plugin-api';
import statisticsBlock from './blocks/statistics';
import { StatisticsView } from './tools/statistics-view';

export default definePlugin({
  blocks: [statisticsBlock],
  tools: [
    {
      name: 'statistics',
      title: 'statistics.title',
      icon: 'rising',
      view: StatisticsView,
      minWidth: 320,
      minHeight: 240,
    },
  ],
});
