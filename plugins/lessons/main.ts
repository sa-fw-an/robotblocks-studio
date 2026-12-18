import { definePlugin } from '@rbs/plugin-api';
import { LessonsTool } from './tools/lessons-tool';

// Room for a lesson's story beside its blocks, and still small enough to dock.
const MIN_WIDTH = 340;
const MIN_HEIGHT = 420;
// After Planet's tile, so the Home screen's own tiles come first.
const HOME_ORDER = 610;

export default definePlugin({
  toolGroups: [{ name: 'learn', title: 'lessons.groups.learn' }],
  tools: [
    {
      name: 'lessons',
      title: 'lessons.title',
      description: 'lessons.toolLine',
      icon: 'compass',
      group: 'lessons.learn',
      opensDocked: true,
      view: LessonsTool,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  pieces: [
    {
      name: 'home',
      space: 'home',
      order: HOME_ORDER,
      label: 'lessons.home.title',
      about: 'lessons.toolLine',
      icon: 'compass',
      act: (api) => {
        api.tools.open('lessons');
      },
    },
  ],
});
