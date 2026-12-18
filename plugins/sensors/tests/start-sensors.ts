import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts, CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PlainValue, PluginContents, Project, ProjectBlock } from '@rbs/plugin-api';
import type { StageColor, StagePointerEvent, StagePointerService } from '../../stage/services';
import contents from '../main';
import info from '../plugin';
import type { SensorsService } from '../sensor-state';

// A plugin's tests may not import another plugin, so each need is a stand-in.
function standIn(name: string, standInContents: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

/** A fake stage: a pointer the test moves, and a colour under every point. */
export type FakeStage = {
  pointer: { at: { x: number; y: number }; isDown: boolean } | undefined;
  color: StageColor;
  rgb: { red: number; green: number; blue: number };
  // Each place a colour was read at, oldest first.
  readAt: { x: number; y: number }[];
  fire(event: StagePointerEvent): void;
  listenerCount(): number;
};

function listenWith<Hear>(listeners: Set<Hear>, hear: Hear): () => void {
  listeners.add(hear);
  return () => {
    listeners.delete(hear);
  };
}

function makeFakeStage(): {
  stage: FakeStage;
  pointer: StagePointerService;
} {
  const listeners = new Set<(event: StagePointerEvent) => void>();
  const stage: FakeStage = {
    pointer: undefined,
    color: { hue: 40, shade: 50, grey: 100 },
    rgb: { red: 255, green: 128, blue: 0 },
    readAt: [],
    fire: (event) => {
      for (const hear of listeners) hear(event);
    },
    listenerCount: () => listeners.size,
  };
  const pointer: StagePointerService = {
    read: () => stage.pointer,
    listen: (hear) => listenWith(listeners, hear),
    letDrag: () => () => undefined,
    colorAt: (at) => {
      stage.readAt.push(at);
      return stage.color;
    },
    rgbAt: (at) => {
      stage.readAt.push(at);
      return stage.rgb;
    },
  };
  return { stage, pointer };
}

function projectWith(blocks: Record<string, ProjectBlock>): Project {
  const made = '2026-10-22T00:00:00Z';
  const empty = { format: 1, id: 'p_test', title: '', created: made, modified: made, app: '' };
  return { ...empty, plugins: [], settings: {}, pluginData: {}, assets: [], stacks: [], blocks };
}

function stageStandIn(fake: ReturnType<typeof makeFakeStage>): CatalogEntry {
  return standIn('stage', {
    start(api) {
      api.services.provide('stage.pointer', fake.pointer);
    },
  });
}

// `home` is the stack a trigger's stacks run as, if it names one.
type Triggered = { name: string; data: PlainValue; home?: string };

function makeBase(
  blocks: Record<string, ProjectBlock>,
  triggered: Triggered[],
  render: { isOn: boolean },
): BaseParts {
  const base = makeBaseStandIns();
  base.findText = (key) => key;
  base.engine = {
    ...base.engine,
    trigger: (name, data, options) => triggered.push({ name, data, home: options?.home }),
    isRendering: () => render.isOn,
  };
  base.program = { ...base.program, read: () => projectWith(blocks) };
  return base;
}

// A stand-in turtle plugin, whose sprites are named `turtle.` and their stack.
function turtleStandIn(): CatalogEntry {
  const stackOfSprite = (sprite: string | undefined) =>
    sprite?.startsWith('turtle.') === true ? sprite.slice('turtle.'.length) : undefined;
  return standIn('turtle', {
    start(api) {
      api.services.provide('turtle', { stackOfSprite });
    },
  });
}

// A stand-in ensemble that names each turtle's stack as the test says.
function ensembleStandIn(memberNames: Record<string, string>): CatalogEntry {
  return standIn('ensemble', {
    start(api) {
      api.services.provide('ensemble', { memberName: (stack: string) => memberNames[stack] });
    },
  });
}

/** Starts sensors with a stand-in stage and turtle, and a stand-in ensemble if `memberNames` is given.
 * `blocks` is the open project's blocks, and every trigger is recorded. */
export async function startSensors(
  blocks: Record<string, ProjectBlock> = {},
  memberNames?: Record<string, string>,
) {
  const fake = makeFakeStage();
  const triggered: Triggered[] = [];
  // A headless render the test can switch on, as the engine does while one runs blocks.
  const render = { isOn: false };
  const base = makeBase(blocks, triggered, render);
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      stageStandIn(fake),
      turtleStandIn(),
      ...(memberNames === undefined ? [] : [ensembleStandIn(memberNames)]),
    ],
    chosen: [info.name, 'turtle', ...(memberNames === undefined ? [] : ['ensemble'])],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  const api = kernel.apiFor(info.name);
  return {
    kernel,
    api,
    stage: fake.stage,
    triggered,
    render,
    sensors: api.services.get<SensorsService>('sensors'),
    // Messages are delivered after the sender's step, so this waits for that.
    pressKey: async (key: string) => {
      kernel.messages.send('app.keyPressed', { key, code: '' });
      await new Promise<void>((resolve) => {
        queueMicrotask(resolve);
      });
    },
    prepare: (isHeadless: boolean) => contents.run?.prepare?.(api, { isHeadless }),
    pressStop: () => contents.run?.stopped?.(api),
  };
}
