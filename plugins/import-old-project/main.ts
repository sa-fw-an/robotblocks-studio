import { definePlugin } from '@rbs/plugin-api';
import { openOldProject } from './open-old-project';
import { repairPlaceholders } from './repair-placeholders';

// Old projects open like our own files: the app asks this plugin for each `.tb` or `.html` file.
export default definePlugin({
  repairPlaceholders,
  start(api) {
    api.files.addOpener({
      extensions: ['.tb', '.html'],
      open: (file) =>
        openOldProject(
          file,
          (added) => api.assets.store(added),
          (key) => api.text.find(key),
        ),
    });
  },
});
