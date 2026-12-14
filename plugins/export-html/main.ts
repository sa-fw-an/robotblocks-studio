import { definePlugin } from '@rbs/plugin-api';
import type { ExporterDefinition, OpenedFile, OpenerResult, PluginApi } from '@rbs/plugin-api';
import { readPlayerPage } from './open-page';

// The app builds the play-only page and puts the project in it as data.
const HTML_EXPORTER: ExporterDefinition = {
  name: 'html',
  label: 'export-html.label',
  extension: 'html',
  mimeType: 'text/html',
  run: (_project, ctx) => ctx.playerPage(),
};

// The app opens the save file the normal way: it asks "Replace or merge?", runs the open check,
// and keeps the added files only then. So the opener has shown the file itself.
async function openPage(api: PluginApi, file: OpenedFile): Promise<OpenerResult> {
  const read = readPlayerPage(file.bytes);
  if ('problem' in read) return { kind: 'problem', key: read.problem };
  await api.files.openProject({
    bytes: read.bytes,
    title: read.title === '' ? file.name : read.title,
  });
  return { kind: 'handled' };
}

// A page this plugin saved opens again as its project.
export default definePlugin({
  exporters: [HTML_EXPORTER],
  start(api) {
    api.files.addOpener({
      extensions: ['.html'],
      open: (file) => openPage(api, file),
    });
  },
});
