// @vitest-environment happy-dom
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { ExportCtx, ExporterDefinition, Project } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import contents from '../main';
import info from '../plugin';

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"></svg>';
const PROJECT: Project = {
  format: 1,
  id: 'p1',
  title: 'Blocks',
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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function findExporter(
  name: string,
): Promise<{ exporter: ExporterDefinition; ctx: ExportCtx }> {
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
  const exporter = kernel.registry.exporters.get(`${info.name}.${name}`);
  if (exporter === undefined) throw new Error(`No exporter called ${name}`);
  // Exporters of the blocks need only the picture, so the other parts fail if they are used.
  const ctx: ExportCtx = {
    api: kernel.apiFor(info.name),
    render: () => Promise.reject(new Error('The blocks picture needs no render')),
    blocksPicture: () => PICTURE,
    playerPage: () => Promise.reject(new Error('The blocks picture needs no page')),
    showProgress: () => undefined,
    signal: new AbortController().signal,
  };
  return { exporter, ctx };
}

// An image that "loads" at once with the picture's size, since happy-dom draws nothing.
class LoadingImage extends EventTarget {
  naturalWidth = 40;
  naturalHeight = 30;
  set src(_url: string) {
    queueMicrotask(() => this.dispatchEvent(new Event('load')));
  }
}

function fakeCanvas(drawn: number[][]): void {
  const context = { drawImage: (_image: unknown, ...place: number[]) => drawn.push(place) };
  // The stand-in only has the one part the PNG maker uses.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) => {
    done(new Blob(['png'], { type }));
  });
}

test('the SVG exporter saves the picture of the blocks the base draws, unchanged', async () => {
  const { exporter, ctx } = await findExporter('svg');

  expect(await exporter.run(PROJECT, ctx)).toBe(PICTURE);
});

test('the PNG exporter draws that picture on a canvas twice its size and saves it as PNG', async () => {
  vi.stubGlobal('Image', LoadingImage);
  const drawn: number[][] = [];
  fakeCanvas(drawn);
  const { exporter, ctx } = await findExporter('png');

  const file = await exporter.run(PROJECT, ctx);

  expect(drawn).toEqual([[0, 0, 80, 60]]);
  expect(file instanceof Blob && file.type).toBe('image/png');
});

test('Alt+B saves the picture of the blocks with the SVG exporter', () => {
  const shortcut = contents.shortcuts?.find((each) => each.keys === 'Alt+B');
  const exporter = shortcut !== undefined && 'exporter' in shortcut ? shortcut.exporter : undefined;

  expect(contents.exporters?.find((each) => each.name === exporter)?.extension).toBe('svg');
});
