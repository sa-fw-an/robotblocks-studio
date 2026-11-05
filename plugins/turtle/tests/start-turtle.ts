import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { BlockCtx, PluginContents } from '@rbs/plugin-api';
import type { MusicNotesService, NoteHearer } from '../../music/services';
import contents from '../main';
import info from '../plugin';
import { makeFakeSprites, makeFakeStage } from './fake-stage';
import type { FakeStage } from './fake-stage';

/** The turtle plugin started on stand-ins: what it booked, and a handle to play notes. */
export type TurtleWorld = {
  stage: FakeStage;
  /** Tells the turtle, as music does, that the block with this ctx plays a note starting at `start`. */
  playNote(ctx: BlockCtx, start: number): void;
  kernel: Awaited<ReturnType<typeof startPlugins>>;
};

function standIn(name: string, plugin: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(definePlugin(plugin)) };
}

function makeFakeNotes(hearers: Set<NoteHearer>): MusicNotesService {
  return {
    listen(hear) {
      hearers.add(hear);
      return () => {
        hearers.delete(hear);
      };
    },
  };
}

// A plugin's tests may not import another plugin, so the stage and music are stand-ins giving fake services (03 §13).
function standIns(stage: FakeStage, hearers: Set<NoteHearer>): CatalogEntry[] {
  return [
    standIn('stage', {
      start(api) {
        api.services.provide('stage', stage);
        api.services.provide('stage.sprites', makeFakeSprites(stage));
      },
    }),
    standIn('music', {
      start(api) {
        api.services.provide('music.notes', makeFakeNotes(hearers));
      },
    }),
  ];
}

/** Starts the turtle plugin with a fake stage and a fake music. */
export async function startTurtle(stage: FakeStage = makeFakeStage()): Promise<TurtleWorld> {
  const hearers = new Set<NoteHearer>();
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, ...standIns(stage, hearers)],
    chosen: [info.name, 'music'],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
  return {
    stage,
    playNote: (ctx, start) => {
      for (const hear of hearers) hear(ctx, start);
    },
    kernel,
  };
}
