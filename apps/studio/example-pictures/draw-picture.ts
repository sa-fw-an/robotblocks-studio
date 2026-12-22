import { createTestClock } from '@rbs/engine';
import type { HeadlessRender, ProjectAsset } from '@rbs/plugin-api';
import type { StagePictureService } from '../../../plugins/stage/services';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../../../plugins/stage/stage-size';
import { catalog } from '../src/catalog';
import { NO_ASSETS, NO_TOOL_WINDOWS, NO_USER_SETTINGS, startBase } from '../src/start-base';
import { findDrawnBox } from './drawn-box';
import type { StageBox } from './drawn-box';
import { hasNotes, paintNotes } from './paint-notes';

const RUN_SECONDS = 20;
const WIDTH = 320;
const HEIGHT = 240;
const WEBP_QUALITY = 0.8;
// The stage is painted this much bigger first, so a small drawing is still sharp when it fills the picture.
const STAGE_SCALE = 3;

function makeCanvas(width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw on a canvas');
  return { canvas, context, width, height };
}

async function readExampleAsset(asset: ProjectAsset): Promise<Uint8Array> {
  const response = await fetch(`/examples/${asset.file}`);
  return new Uint8Array(await response.arrayBuffer());
}

/** Opens an example with every plugin and runs it with no screen, as an export does. */
async function runExample(projectText: string) {
  const clock = createTestClock();
  const base = await startBase({
    catalog,
    chosen: catalog.map((entry) => entry.info.name),
    clock,
    timer: clock,
    presetSettings: {},
    ...NO_USER_SETTINGS,
    ...NO_TOOL_WINDOWS,
    announce: () => undefined,
    notify: () => undefined,
    assets: { ...NO_ASSETS, read: readExampleAsset },
    reportError: (error) => {
      window.reportError(error);
    },
  });
  base.program.open(projectText);
  const api = base.kernel.apiFor('stage');
  const render = await api.engine.renderHeadless(base.program.read(), {
    seed: 1,
    maxTime: RUN_SECONDS,
  });
  return { stage: api.services.get<StagePictureService>('stage.picture'), render };
}

// Paints the whole stage, then copies the part with the drawing into the small picture.
async function paintStage(
  stage: StagePictureService,
  render: HeadlessRender,
  box: StageBox,
): Promise<OffscreenCanvas> {
  const whole = makeCanvas(STAGE_WIDTH * STAGE_SCALE, STAGE_HEIGHT * STAGE_SCALE);
  await stage.paint(render.bookings, whole, render.endTime);
  const small = makeCanvas(WIDTH, HEIGHT);
  small.context.imageSmoothingQuality = 'high';
  small.context.scale(WIDTH / box.width, HEIGHT / box.height);
  small.context.drawImage(whole.canvas, -box.left, -box.top, STAGE_WIDTH, STAGE_HEIGHT);
  return small.canvas;
}

async function paintExample(projectText: string): Promise<OffscreenCanvas | undefined> {
  const { stage, render } = await runExample(projectText);
  const box = findDrawnBox(stage.pictureAfter(render.bookings), WIDTH / HEIGHT);
  if (box !== undefined) return paintStage(stage, render, box);
  if (!hasNotes(render.bookings)) return undefined;
  const small = makeCanvas(WIDTH, HEIGHT);
  paintNotes(small, render.bookings);
  return small.canvas;
}

/** The bytes of an example's WebP picture: what it draws on the stage, or its tune when it draws nothing.
 * Undefined when it does neither, like a game that waits for a click. */
export async function drawPicture(file: string): Promise<number[] | undefined> {
  const project = await fetch(`/examples/${file}`);
  const canvas = await paintExample(await project.text());
  if (canvas === undefined) return undefined;
  const picture = await canvas.convertToBlob({ type: 'image/webp', quality: WEBP_QUALITY });
  return [...new Uint8Array(await picture.arrayBuffer())];
}
