import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { openOldProject } from './open-old-project';
import type { OpenedFile, OpenedProject } from './open-old-project';

/** The app's file openers, as the base's `api.files` gives them: a stand-in until that part of the Plugin API lands. */
type FilesApi = {
  addOpener(opener: { extensions: string[]; open(file: OpenedFile): Promise<OpenedProject> }): void;
};

// Old projects open like our own files: the app asks this plugin for each `.tb` or `.html` file.
export default definePlugin({
  start(api) {
    // A checked boundary: older bases have no `files`, and then nothing is added.
    const { files } = api as PluginApi & { files?: FilesApi };
    files?.addOpener({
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
