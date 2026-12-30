import { definePlugin } from '@rbs/plugin-api';
import { findSavePointsState, restoreKeeping, startSavePointsState } from './save-points-state';
import type { SavePointsRestoreService } from './services';
import { SavePointsView } from './tools/save-points-view';

// A window opens at its smallest size, so this fits a name, a time and three buttons.
const MIN_WIDTH = 360;
const MIN_HEIGHT = 240;

export default definePlugin({
  tools: [
    {
      name: 'list',
      title: 'save-points.title',
      icon: 'bookmark',
      description: 'save-points.toolLine',
      group: 'tools.project',
      color: 'logic.action',
      view: SavePointsView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  // Save points belong to the project, so the project menu lists them too, not only the tools list.
  projectMenuItems: [
    {
      name: 'open',
      label: 'save-points.open',
      help: 'save-points.toolLine',
      icon: 'bookmark',
      act: (api) => {
        api.tools.open('list');
      },
    },
  ],
  messages: ['restored'],
  start(api) {
    startSavePointsState(api);
    const restore: SavePointsRestoreService = {
      restore: (saveFile) =>
        restoreKeeping(findSavePointsState(api), saveFile, api.text.find('beforeGoingBack')),
    };
    api.services.provide('save-points.restore', restore);
  },
});
