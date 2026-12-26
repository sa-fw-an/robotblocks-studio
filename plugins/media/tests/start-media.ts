import { makeCtxStandIns } from '@rbs/kernel';
import { makeBaseStandIns } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  EditStep,
  PlainObject,
  Project,
  ProjectAsset,
} from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import type { HitBooking, SoundService } from '../../sound/services';
import type { StageDrawing, StageService, StageSprite } from '../../stage/services';
import type { TurtleService } from '../../turtle/services';
import contents from '../main';
import memory from '../memory';
import info from '../plugin';

/** A picture asset the test project holds, and its bytes in this browser. */
export const PICTURE: ProjectAsset = {
  id: 'a1',
  name: 'drum.png',
  type: 'image/png',
  size: 3,
  hash: 'h1',
  file: 'assets/a1.png',
};
export const SOUND: ProjectAsset = { ...PICTURE, id: 'a2', name: 'bell.mp3', type: 'audio/mpeg' };

/** Everything the stand-in stage and sound were asked to do, in order. */
export type Happened = {
  drawings: { at: number; drawing: StageDrawing }[];
  sprites: { at: number; id: string; sprite: StageSprite | 'hidden' }[];
  costumes: { at: number; id: string; costume: unknown }[];
  hits: HitBooking[];
  stops: { instrument: string; at: number }[];
  instruments: string[];
  steps: EditStep[];
  announced: string[];
  notified: string[];
  visuals: (() => void)[];
};

/** The turtle plugin as media asks it: the stack a thread drives, where that turtle is, and how it writes. */
type TurtleFacts = Pick<TurtleService, 'drivenStack' | 'read' | 'writing' | 'drawAfterMoves'>;

/** A turtle plugin whose every turtle stands where `turtle` says, writing in black. */
function turtleStandingAt(turtle: StageSprite): TurtleFacts & Pick<TurtleService, 'spriteId'> {
  const pen = { color: { hue: 0, shade: 0, grey: 0 }, translucency: 0, size: 1 };
  return {
    drivenStack: (ctx) => ctx.thread.home,
    read: () => ({ ...turtle.at, heading: turtle.heading, hue: 0 }),
    writing: () => ({ pen, font: 'sans-serif' }),
    drawAfterMoves: () => false,
    spriteId: (stack) => `turtle.${stack}`,
  };
}

/** Whether music's Mute or Solo silences the threads, and how loud the Mixer plays them. */
type MusicSays = { isSilent?: boolean; mixVolume?: number };

function makeStandIns(
  happened: Happened,
  music: MusicSays | undefined,
  turtleFacts: TurtleFacts | undefined,
): CatalogEntry[] {
  const stage: Pick<StageService, 'draw' | 'showSprite' | 'hideSprite'> = {
    draw: (at, drawing) => happened.drawings.push({ at, drawing }),
    showSprite: (at, id, sprite) => happened.sprites.push({ at, id, sprite }),
    hideSprite: (at, id) => happened.sprites.push({ at, id, sprite: 'hidden' }),
  };
  const sound: Pick<SoundService, 'registerInstrument' | 'load' | 'hit' | 'stopInstrument'> = {
    registerInstrument: (name) => happened.instruments.push(name),
    load: () => Promise.resolve({ failed: [] }),
    hit: (hit) => happened.hits.push(hit),
    stopInstrument: (instrument, at) => happened.stops.push({ instrument, at }),
  };
  return [
    makeServicePlugin('stage', {
      stage,
      'stage.sprites': {
        findSprite: (id: string) => {
          const last = happened.sprites.findLast((shown) => shown.id === id);
          return last?.sprite === 'hidden' ? undefined : last?.sprite;
        },
        setCostume: (at: number, id: string, costume: unknown) =>
          happened.costumes.push({ at, id, costume }),
      },
    }),
    makeServicePlugin('sound', { sound }),
    ...optionalStandIns(music, turtleFacts),
  ];
}

// Music and turtle are on only when a test asks for them.
function optionalStandIns(music: MusicSays | undefined, turtleFacts: TurtleFacts | undefined) {
  return [
    makeServicePlugin('music', {
      music: { isSilent: () => music?.isSilent === true, mixVolume: () => music?.mixVolume },
    }),
    makePlugin('turtle', {
      contents: {
        start(api) {
          if (turtleFacts !== undefined) api.services.provide('turtle', turtleFacts);
        },
      },
    }),
  ];
}

function projectWith(assets: ProjectAsset[]): Project {
  return { ...EMPTY_PROJECT, assets };
}

function makeBase(
  happened: Happened,
  project: Project,
  hasBytes: boolean,
  render: { isOn: boolean },
) {
  const base = makeBaseStandIns();
  base.engine = { ...base.engine, isRendering: () => render.isOn };
  base.findText = (key) => key;
  base.announce = (words) => happened.announced.push(words);
  base.notify = ({ words }) => happened.notified.push(words);
  base.assets = {
    read: () => Promise.resolve(hasBytes ? new Uint8Array([1, 2, 3]) : undefined),
    store: (file) => Promise.resolve({ ...PICTURE, name: file.name }),
  };
  base.program = {
    read: () => project,
    apply: (step) => {
      happened.steps.push(step);
      for (const change of step.changes)
        if (change.kind === 'addAsset') project.assets.push(change.asset);
    },
    findSlotValues: () => project.assets.map((asset) => ({ asset: asset.id })),
  };
  base.time = { ...base.time, bookVisual: (_at, show) => happened.visuals.push(show) };
  return base;
}

function makeHappened(): Happened {
  return {
    drawings: [],
    sprites: [],
    costumes: [],
    hits: [],
    stops: [],
    instruments: [],
    steps: [],
    announced: [],
    notified: [],
    visuals: [],
  };
}

type MediaOptions = {
  assets?: ProjectAsset[];
  hasBytes?: boolean;
  // The turtle plugin is on, with every turtle standing at this sprite, when this is given.
  turtle?: StageSprite;
  isSoundOn?: boolean;
  // Music is on only when this is given, and says this of every thread.
  music?: MusicSays;
  // The turtle plugin is on, as these facts say, when this is given.
  turtleFacts?: TurtleFacts;
};

function turtleFactsOf(options: MediaOptions): TurtleFacts | undefined {
  if (options.turtle === undefined) return options.turtleFacts;
  return turtleStandingAt(options.turtle);
}

function chosenPlugins(options: MediaOptions): string[] {
  return [
    info.name,
    ...(options.isSoundOn === false ? [] : ['sound']),
    ...(options.music === undefined ? [] : ['music']),
    ...(turtleFactsOf(options) === undefined ? [] : ['turtle']),
  ];
}

/** Starts media with stand-in stage and sound; each turtle stands where `turtle` says, if anywhere. */
export async function startMedia(options: MediaOptions = {}) {
  const happened = makeHappened();
  const project = projectWith(options.assets ?? []);
  // A headless render the test can switch on, as the engine does while one runs blocks.
  const render = { isOn: false };
  const kernel = await startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      ...makeStandIns(happened, options.music, turtleFactsOf(options)),
    ],
    chosenPlugins(options),
    makeBase(happened, project, options.hasBytes ?? true, render),
  );
  const api = kernel.apiFor(info.name);
  return {
    kernel,
    api,
    project,
    happened,
    render,
    prepare: (isHeadless = false) => contents.run?.prepare?.(api, { isHeadless }),
    pressStop: () => contents.run?.stopped?.(api),
    ctx: makeBlockCtx(kernel.apiFor(info.name).services),
  };
}

function makeBlockCtx(services: {
  get: (name: string) => unknown;
  find: (name: string) => unknown;
}) {
  const shared: PlainObject = structuredClone(memory.shared ?? {});
  // Only what the media blocks use: their services, the run time, the thread and shared memory.
  const ctx: BlockCtx = {
    ...makeCtxStandIns(),
    now: () => 1.5,
    thread: { id: 7, name: 'Stack 1', stack: 's1', home: 's1' },
    // Each block names the service type it wants; the test hands in that service.
    service: (name) => services.find(name) as never,
    // The shared memory is made from media's own memory.ts, so it has the type media asks for.
    sharedMemory: () => shared as never,
    fail: (code, params) => {
      throw new FakeFailure(code, params);
    },
  };
  return ctx;
}

/** Runs a block that never pauses and gives back what it returned. */
export function runBlock(block: BlockDefinition, ctx: BlockCtx, slots: AnySlotValues = {}) {
  if (block.shape === 'start' || block.run === undefined)
    throw new Error(`${block.name} has no run`);
  return block.run(ctx, slots);
}
