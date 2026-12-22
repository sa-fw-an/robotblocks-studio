import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts, CatalogEntry } from '@rbs/kernel';
import { definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type {
  BlockCtx,
  BlockId,
  EditStep,
  PluginContents,
  Project,
  RunState,
} from '@rbs/plugin-api';
import type { MusicNotesService, NoteHearer } from '../../music/services';
import type { StagePoint, StagePointerEvent, StagePointerService } from '../../stage/services';
import contents from '../main';
import { EMPTY_PROJECT } from './fake-ctx';
import info from '../plugin';
import { makeFakeSprites, makeFakeStage } from './fake-stage';
import type { FakeStage } from './fake-stage';

type PointerListener = (event: StagePointerEvent) => void;
type DragRule = {
  canDrag: (sprite: string) => boolean;
  dropped: (sprite: string, at: StagePoint) => void;
};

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
  /** Whether the stage would let the user drag the sprite with this id now. */
  canDrag(sprite: string): boolean;
  /** Lets go of the sprite with this id at a stage point, as the stage does after a drag. */
  drop(sprite: string, at: StagePoint): void;
  // The project as the program holds it now. Each step applied changes it, as the program would.
  program: { project: Project; applied: EditStep[] };
  kernel: Awaited<ReturnType<typeof startPlugins>>;
};

function standIn(name: string, plugin: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(definePlugin(plugin)) };
}

function makeFakePointer(
  listeners: Set<PointerListener>,
  dragRules: Set<DragRule>,
): StagePointerService {
  return {
    read: () => undefined,
    listen(hear) {
      listeners.add(hear);
      return () => {
        listeners.delete(hear);
      };
    },
    letDrag(canDrag, dropped) {
      const rule = { canDrag, dropped };
      dragRules.add(rule);
      return () => {
        dragRules.delete(rule);
      };
    },
    colorAt: () => ({ hue: 0, shade: 100, grey: 0 }),
    rgbAt: () => ({ red: 255, green: 255, blue: 255 }),
  };
}

// Only the plugin data changes the turtle makes; any other change is left out.
function applyPluginData(project: Project, step: EditStep): Project {
  let pluginData = project.pluginData;
  for (const change of step.changes) {
    if (change.kind !== 'setPluginData') continue;
    const others = Object.entries(pluginData).filter(([plugin]) => plugin !== change.plugin);
    const kept = change.after === undefined ? [] : [[change.plugin, change.after] as const];
    pluginData = Object.fromEntries([...others, ...kept]);
  }
  return { ...project, pluginData };
}

// A program that holds the world's project and changes it by each step it is given.
function makeFakeProgram(program: TurtleWorld['program']): BaseParts['program'] {
  return {
    read: () => program.project,
    apply: (step) => {
      program.applied.push(step);
      program.project = applyPluginData(program.project, step);
    },
    findSlotValues: () => [],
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
    moveTiming: () => 'at-once',
    listenToTimes: () => () => undefined,
  };
}

// A plugin's tests may not import another plugin, so the stage and music are stand-ins giving fake services.
function standIns(stage: FakeStage, pointer: StagePointerService, hearers: Set<NoteHearer>) {
  return [
    standIn('stage', {
      start(api) {
        api.services.provide('stage', stage);
        api.services.provide('stage.sprites', makeFakeSprites(stage));
        api.services.provide('stage.pointer', pointer);
        api.services.provide('stage.viewMenu', { offerSwitch: () => undefined });
      },
    }),
    standIn('music', {
      start(api) {
        api.services.provide('music.notes', makeFakeNotes(hearers));
      },
    }),
  ];
}

// What the stage's pointer would do with the rules the turtle gave it.
function dragHandles(dragRules: Set<DragRule>): Pick<TurtleWorld, 'canDrag' | 'drop'> {
  return {
    canDrag: (sprite) => [...dragRules].some((rule) => rule.canDrag(sprite)),
    drop: (sprite, at) => {
      for (const rule of dragRules) if (rule.canDrag(sprite)) rule.dropped(sprite, at);
    },
  };
}

/** Starts the turtle plugin with a fake stage, and a fake music unless `isMusicOn` is false, on a stopped program. */
export async function startTurtle({ isMusicOn = true } = {}): Promise<TurtleWorld> {
  const stage = makeFakeStage();
  const listeners = new Set<PointerListener>();
  const dragRules = new Set<DragRule>();
  const hearers = new Set<NoteHearer>();
  const shownBlocks: BlockId[] = [];
  const run: TurtleWorld['run'] = { status: 'stopped' };
  const program: TurtleWorld['program'] = { project: EMPTY_PROJECT, applied: [] };
  const standInBase = makeBaseStandIns();
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      ...standIns(stage, makeFakePointer(listeners, dragRules), hearers),
    ],
    chosen: isMusicOn ? [info.name, 'music'] : [info.name],
    base: {
      ...standInBase,
      tools: { ...standInBase.tools, showBlock: (id) => shownBlocks.push(id) },
      engine: { ...standInBase.engine, status: () => run.status },
      program: makeFakeProgram(program),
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
    ...dragHandles(dragRules),
    program,
    kernel,
  };
}
