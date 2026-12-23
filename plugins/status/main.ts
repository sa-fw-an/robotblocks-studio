import { definePlugin } from '@rbs/plugin-api';
import statusBlock from './blocks/status';
import { StatusView } from './status-view';

// A window opens at its smallest size, so this fits a few columns of the table.
const MIN_WIDTH = 320;
const MIN_HEIGHT = 200;

// The columns of the palette's Status: a print block for each.
const FIRST_COLUMNS = [
  'music.current-pitch',
  'music.beat-count',
  'music.bar-count',
  'music.whole-notes-played',
  'music.tempo',
];

export default definePlugin({
  blocks: [statusBlock],
  templates: [
    {
      name: 'status',
      palette: 'tools.tools',
      block: {
        name: 'status.status',
        inside: {
          do: FIRST_COLUMNS.map((name) => ({ name: 'logic.print', plugged: { value: { name } } })),
        },
      },
      insteadOf: 'status.status',
    },
  ],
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
