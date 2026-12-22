import { existsSync, readFileSync } from 'node:fs';
import { createTestClock } from '@rbs/engine';
import type { CatalogEntry } from '@rbs/kernel';
import type { OpenProblem } from '@rbs/program';
import { isPlainObject } from '@rbs/plugin-api';
import type { ProjectAsset, SentMessage } from '@rbs/plugin-api';
import type {
  HitBooking,
  NoteBooking,
  SoundMicService,
  SoundService,
} from '../../../plugins/sound/services';
import { readColor } from '../../../plugins/stage/color-reading';
import type {
  StageGridsService,
  StagePointerService,
  StageSpritesService,
} from '../../../plugins/stage/services';
import { drawingsOn, makeFakeStage } from '../../../plugins/turtle/tests/fake-stage';
import type { FakeStage } from '../../../plugins/turtle/tests/fake-stage';
import { catalog } from '../src/catalog';
import { NO_ASSETS, NO_TOOL_WINDOWS, NO_USER_SETTINGS, startBase } from '../src/start-base';
import { makeTestPlugin } from './test-base';

// About 20 seconds of each example is enough to hear its notes and see it draw.
const EXAMPLE_SECONDS = 20;
const EVERY_PLUGIN = catalog.map((entry) => entry.info.name);

/** One example, as `examples/examples.json` lists it. */
export type ListedExample = { file: string; title: string; unsupported: string[] };

/** What a headless run of an example did: what opening found, its failures, its notes and its drawings. */
export type ExampleRun = {
  problems: OpenProblem[];
  failures: { blockName: string; code: string }[];
  noteCount: number;
  drawingCount: number;
  // The turtles shown on the stage at run time 0, each once, in the order they first showed.
  turtlesAtStart: string[];
  // Each time a sprite was shown or moved: its id and the run time it shows at.
  spriteShows: { id: string; at: number }[];
};

export function readExampleFile(name: string): string {
  return readFileSync(new URL(`../examples/${name}`, import.meta.url), 'utf8');
}

// The examples' pictures ship beside them, as the app serves them, so an image block finds its file.
function readExampleAsset(asset: ProjectAsset): Promise<Uint8Array | undefined> {
  const url = new URL(`../examples/${asset.file}`, import.meta.url);
  return Promise.resolve(existsSync(url) ? new Uint8Array(readFileSync(url)) : undefined);
}

/** The list of shipped examples. */
export function readExampleList(): ListedExample[] {
  // A checked boundary: examples.json is a file we write in this shape.
  return JSON.parse(readExampleFile('examples.json')) as ListedExample[];
}

function makeRecordingSound(notes: (NoteBooking | HitBooking)[]): CatalogEntry {
  const sound: SoundService = {
    registerInstrument: () => undefined,
    listInstruments: () => [],
    listTunedInstruments: () => [],
    load: () => Promise.resolve({ failed: [] }),
    play: (note) => notes.push(note),
    hit: (hit) => notes.push(hit),
    setMasterVolume: () => undefined,
    playNow: () => undefined,
    hitNow: () => undefined,
    silence: () => undefined,
    stopInstrument: () => undefined,
    holdNow: () => undefined,
    bendNow: () => undefined,
    releaseNow: () => undefined,
    playPreview: () => () => undefined,
  };
  // A headless run never opens the microphone, so it always hears silence.
  const mic: SoundMicService = {
    open: () => Promise.resolve(false),
    read: () => ({ loudness: 0, hz: 0, sureness: 0 }),
    close: () => undefined,
    startRecording: () => Promise.resolve(false),
    stopRecording: () => Promise.resolve(undefined),
  };
  return makeTestPlugin('sound', [], {
    start(api) {
      api.services.provide('sound', sound);
      api.services.provide('sound.mic', mic);
    },
  });
}

// A headless run has no pointer on the stage, and nothing drawn under it but white.
const OFF_STAGE_POINTER: StagePointerService = {
  read: () => undefined,
  listen: () => () => undefined,
  letDrag: () => () => undefined,
  colorAt: () => ({ hue: 0, shade: 100, grey: 0 }),
  rgbAt: () => ({ red: 255, green: 255, blue: 255 }),
};

// Costumes and effects need a picture, which a headless run never has; sprites are found from the fake's bookings.
function fakeSprites(stage: FakeStage): StageSpritesService {
  return {
    setCostume: () => undefined,
    playEffect: () => undefined,
    placeNow: () => undefined,
    findSprite: (id) => {
      const shown = stage.bookings.flatMap((booking) =>
        booking.kind === 'showSprite' && booking.id === id ? [booking.sprite] : [],
      );
      return shown.at(-1);
    },
  };
}

// The real stage plugin's blocks, but its service is the fake that records each drawing.
// The real run hooks look after the real picture, so they are left out with it.
function withFakeStage(stage: FakeStage): CatalogEntry {
  const realStage = catalog.find((entry) => entry.info.name === 'stage');
  if (realStage === undefined) throw new Error('The catalog has no stage plugin');
  return {
    info: realStage.info,
    load: async () => ({
      ...(await realStage.load()),
      run: {},
      start(api) {
        // The stage's blocks and music's staffs also change the background, grid and view; the fake ignores those.
        const ignore = () => undefined;
        // Colours are read as the real stage reads them, so a fraction or "70, 50, 100" works.
        api.services.provide('stage', {
          ...stage,
          readColor,
          setBackground: ignore,
          showGrid: ignore,
          scroll: ignore,
        });
        api.services.provide('stage.sprites', fakeSprites(stage));
        const grids: StageGridsService = { showRowGrid: ignore, offerGrids: ignore };
        api.services.provide('stage.grids', grids);
        api.services.provide('stage.viewMenu', { offerSwitch: ignore });
        api.services.provide('stage.pointer', OFF_STAGE_POINTER);
      },
    }),
  };
}

function turtlesShownAtStart(stage: FakeStage): string[] {
  const ids = stage.bookings.flatMap((booking) =>
    booking.kind === 'showSprite' && booking.at === 0 && booking.id.startsWith('turtle.')
      ? [booking.id]
      : [],
  );
  return [...new Set(ids)];
}

function readFailure(message: SentMessage, blockNameOf: (id: string) => string) {
  const data = isPlainObject(message.data) ? message.data : {};
  const id = typeof data.block === 'string' ? data.block : '';
  return { blockName: blockNameOf(id), code: typeof data.code === 'string' ? data.code : '' };
}

/** Opens an example with every plugin, a recording sound and a fake stage, and renders it with no screen, as an export does. */
export async function runExample(fileText: string): Promise<ExampleRun> {
  const notes: (NoteBooking | HitBooking)[] = [];
  const stage = makeFakeStage();
  const realPlugins = catalog.filter((entry) => !['sound', 'stage'].includes(entry.info.name));
  const clock = createTestClock();
  const base = await startBase({
    catalog: [...realPlugins, makeRecordingSound(notes), withFakeStage(stage)],
    chosen: EVERY_PLUGIN,
    clock,
    timer: clock,
    presetSettings: {},
    ...NO_USER_SETTINGS,
    ...NO_TOOL_WINDOWS,
    announce: () => undefined,
    notify: () => undefined,
    assets: { ...NO_ASSETS, read: readExampleAsset },
    reportError: (error) => {
      throw error;
    },
  });
  const problems = base.program.open(fileText);
  const result = await base.kernel.apiFor('logic').engine.renderHeadless(base.program.read(), {
    seed: 1,
    maxTime: EXAMPLE_SECONDS,
  });
  const errors = result.messages.filter((message) => message.name === 'run.blockFailed');
  const blockNameOf = (id: string) => base.program.read().blocks[id]?.name ?? '';
  return {
    problems,
    failures: errors.map((message) => readFailure(message, blockNameOf)),
    noteCount: notes.length,
    // A clear only wipes the stage, so it doesn't count as drawing.
    drawingCount: drawingsOn(stage).filter((drawing) => drawing.kind !== 'clear').length,
    turtlesAtStart: turtlesShownAtStart(stage),
    spriteShows: stage.bookings.flatMap((booking) =>
      booking.kind === 'showSprite' ? [{ id: booking.id, at: booking.at }] : [],
    ),
  };
}
