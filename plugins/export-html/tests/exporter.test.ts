import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { ExportCtx, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';

const PROJECT: Project = {
  format: 1,
  id: 'p1',
  title: 'Song',
  created: '',
  modified: '',
  app: '0.1.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

test('the HTML exporter saves the play-only page the app made, as an .html file', async () => {
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
  const exporter = kernel.registry.exporters.get('export-html.html');
  // The page needs no render and no blocks picture, so those parts fail if they are used.
  const ctx: ExportCtx = {
    api: kernel.apiFor(info.name),
    render: () => Promise.reject(new Error('The page needs no render')),
    blocksPicture: () => {
      throw new Error('The page needs no blocks picture');
    },
    playerPage: () => Promise.resolve('<html>Song</html>'),
    showProgress: () => undefined,
    signal: new AbortController().signal,
  };

  const file = await exporter?.run(PROJECT, ctx);

  expect(file).toBe('<html>Song</html>');
  expect(exporter?.extension).toBe('html');
  expect(exporter?.mimeType).toBe('text/html');
});
