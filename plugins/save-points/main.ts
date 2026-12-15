import { definePlugin } from '@rbs/plugin-api';
import { restoreSavePoint } from './restore-save-point';
import { startSavePointsState } from './save-points-state';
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
      view: SavePointsView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  // Save points belong to the project, so Settings › Project lists them too, not only Tools….
  settingsActions: [
    {
      name: 'open',
      label: 'save-points.open',
      icon: 'bookmark',
      act: (api) => {
        api.tools.open('list');
      },
    },
  ],
  start(api) {
    startSavePointsState(api);
    const restore: SavePointsRestoreService = {
      restore: (saveFile) => restoreSavePoint(api, saveFile),
    };
    api.services.provide('save-points.restore', restore);
  },
});
