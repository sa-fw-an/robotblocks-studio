import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { BlockCtx, BlockId, PluginContents, RunState } from '@rbs/plugin-api';
import type { MusicNotesService, NoteHearer } from '../../music/services';
import type { StagePointerEvent, StagePointerService } from '../../stage/services';
import contents from '../main';
import info from '../plugin';
import { makeFakeSprites, makeFakeStage } from './fake-stage';
import type { FakeStage } from './fake-stage';

type PointerListener = (event: StagePointerEvent) => void;

/** The turtle plugin started on stand-ins: what it booked and showed, and handles to play notes and click. */
export type TurtleWorld = {
  stage: FakeStage;
  // The blocks the turtle asked the editor to show.
  shownBlocks: BlockId[];
  // What `api.engine.status()` says; a test changes it.
  run: { status: RunState };
  /** Tells the turtle, as music does, that the block with this ctx plays a note starting at `start`. */
  playNote(ctx: BlockCtx, start: number): void;
  /** Clicks on the stage, on the sprite with this id or on none. */
  click(sprite: string | undefined): void;
  kernel: Awaited<ReturnType<typeof startPlugins>>;
};

function standIn(name: string, plugin: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(definePlugin(plugin)) };
}

function makeFakePointer(listeners: Set<PointerListener>): StagePointerService {
  return {
    read: () => undefined,
    listen(hear) {
      listeners.add(hear);
      return () => {
        listeners.delete(hear);
      };
    },
    colorAt: () => ({ hue: 0, shade: 100, grey: 0 }),
    rgbAt: () => ({ red: 255, green: 255, blue: 255 }),
  };
}

function makeFakeNotes(hearers: Set<NoteHearer>): MusicNotesService {
  return {
    listen(hear) {
      hearers.add(hear);
      return () => {
        hearers.delete(hear);
      };
    },
    isBuilding: () => false,
    listenToTimes: () => () => undefined,
  };
}

// A plugin's tests may not import another plugin, so the stage and music are stand-ins giving fake services.
function standIns(stage: FakeStage, listeners: Set<PointerListener>, hearers: Set<NoteHearer>) {
  return [
    standIn('stage', {
      start(api) {
        api.services.provide('stage', stage);
        api.services.provide('stage.sprites', makeFakeSprites(stage));
        api.services.provide('stage.pointer', makeFakePointer(listeners));
      },
    }),
    standIn('music', {
      start(api) {
        api.services.provide('music.notes', makeFakeNotes(hearers));
      },
    }),
  ];
}

/** Starts the turtle plugin with a fake stage, and a fake music unless `isMusicOn` is false, on a stopped program. */
export async function startTurtle({ isMusicOn = true } = {}): Promise<TurtleWorld> {
  const stage = makeFakeStage();
  const listeners = new Set<PointerListener>();
  const hearers = new Set<NoteHearer>();
  const shownBlocks: BlockId[] = [];
  const run: TurtleWorld['run'] = { status: 'stopped' };
  const standInBase = makeBaseStandIns();
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      ...standIns(stage, listeners, hearers),
    ],
    chosen: isMusicOn ? [info.name, 'music'] : [info.name],
    base: {
      ...standInBase,
      tools: { ...standInBase.tools, showBlock: (id) => shownBlocks.push(id) },
      engine: { ...standInBase.engine, status: () => run.status },
    },
    reportError: (error) => {
      throw error;
    },
  });
  return {
    stage,
    shownBlocks,
    run,
    playNote: (ctx, start) => {
      for (const hear of hearers) hear(ctx, start);
    },
    click: (sprite) => {
      for (const hear of listeners) hear({ kind: 'click', at: { x: 0, y: 0 }, sprite });
    },
    kernel,
  };
}
