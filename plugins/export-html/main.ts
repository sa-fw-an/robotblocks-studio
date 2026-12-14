import { definePlugin } from '@rbs/plugin-api';
import type { ExporterDefinition } from '@rbs/plugin-api';
import { openPlayerPage } from './open-page';

// The app builds the play-only page and puts the project in it as data.
const HTML_EXPORTER: ExporterDefinition = {
  name: 'html',
  label: 'export-html.label',
  extension: 'html',
  mimeType: 'text/html',
  run: (_project, ctx) => ctx.playerPage(),
};

// A page this plugin saved opens again as its project.
export default definePlugin({
  exporters: [HTML_EXPORTER],
  start(api) {
    api.files.addOpener({
      extensions: ['.html'],
      open: (file) => openPlayerPage(file, (added) => api.assets.store(added)),
    });
  },
});
