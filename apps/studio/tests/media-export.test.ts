import type { HeadlessRender } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import type { StagePictureService } from '../../../plugins/stage/services';
import { makeFakeContext } from '../../../plugins/stage/tests/fake-context';
import type { FakeContext } from '../../../plugins/stage/tests/fake-context';
import { colorOf, RED_THEN_BLUE, stubBrowserGif } from '../../../plugins/stage/tests/gif-world';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

const GIF_ASSET = {
  id: 'a1',
  name: 'dancing.gif',
  type: 'image/gif',
  size: RED_THEN_BLUE.length,
  hash: 'hash-dancing',
  file: 'assets/hash-dancing.gif',
};

// One Start block that shows the GIF (red for 0.5 s, then blue for 0.5 s), then waits 0.75 s.
const PROJECT = {
  format: 1,
  id: 'p_media_export',
  title: 'Dancing',
  created: '2026-11-03T00:00:00Z',
  modified: '2026-11-03T00:00:00Z',
  app: '0.7.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [GIF_ASSET],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'a1' } },
    a1: { name: 'media.show', slots: { size: 100, what: { block: 'v1' } }, next: 'a2' },
    v1: { name: 'media.image', slots: { file: { asset: GIF_ASSET.id } } },
    a2: { name: 'logic.wait', slots: { seconds: 0.75 } },
  },
};

// A stand-in for the browser's OffscreenCanvas, keeping each context it makes: the backdrop layer, the drawing layer, then the sprites.
class FakeCanvas {
  static contexts: FakeContext[] = [];
  readonly context = makeFakeContext();
  constructor() {
    FakeCanvas.contexts.push(this.context);
  }
  getContext() {
    return this.context;
  }
}

// The project just opened, with the GIF's bytes kept in this browser, rendered as an exporter does.
async function renderDancing(): Promise<{ base: TestBase; render: HeadlessRender }> {
  const assets = {
    store: () => Promise.reject(new Error('not used')),
    read: () => Promise.resolve(RED_THEN_BLUE),
  };
  const base = await startTestBase(['logic', 'stage', 'media'], [], { assets });
  openProject(base, JSON.stringify(PROJECT));
  const api = base.kernel.apiFor('media');
  return { base, render: await api.engine.renderHeadless(api.program.read()) };
}

function pictureService(base: TestBase): StagePictureService {
  return base.kernel.apiFor('media').services.get<StagePictureService>('stage.picture');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('a render right after opening records the shown picture, so exports have it', async () => {
  const { render } = await renderDancing();

  const shown = render.bookings.filter((booking) => booking.name === 'stage.sprite');

  expect(shown).toHaveLength(1);
  expect(JSON.stringify(shown)).toMatch(/"image":"blob:/);
});

test('the PNG export paints the shown GIF at the frame showing when the run ends', async () => {
  const { base, render } = await renderDancing();
  stubBrowserGif(RED_THEN_BLUE);
  const context = makeFakeContext();

  await pictureService(base).paint(render.bookings, { context, width: 1200, height: 900 }, 0.75);

  expect(colorOf(context.drawnImages[0])).toBe('blue');
});

test('the Stage video shows the shown GIF changing frame over time', async () => {
  const { base, render } = await renderDancing();
  stubBrowserGif(RED_THEN_BLUE);
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  FakeCanvas.contexts = [];
  const film = await pictureService(base).startFilm(render.bookings, {
    context: makeFakeContext(),
    width: 960,
    height: 720,
  });

  const colors = [0.2, 0.7].map((runTime) => {
    const spriteLayer = FakeCanvas.contexts[2]?.drawnImages;
    spriteLayer?.splice(0);
    film.paintAt(runTime);
    return colorOf(spriteLayer?.[0]);
  });

  expect(colors).toEqual(['red', 'blue']);
});
