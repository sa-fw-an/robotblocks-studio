import { definePlugin } from '@rbs/plugin-api';
import statisticsBlock from './blocks/statistics';
import { StatisticsView } from './tools/statistics-view';

// A window opens at its smallest size, so this fits both parts for a small project without scrolling.
const MIN_WIDTH = 360;
const MIN_HEIGHT = 380;

export default definePlugin({
  blocks: [statisticsBlock],
  tools: [
    {
      name: 'statistics',
      title: 'statistics.title',
      icon: 'barChart',
      description: 'statistics.toolLine',
      group: 'tools.check',
      color: 'data.heap',
      view: StatisticsView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
});
