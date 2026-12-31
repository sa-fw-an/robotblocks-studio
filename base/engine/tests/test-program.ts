import type { BlockId, PluginApi, Project, ProjectBlock, ServiceName } from '@rbs/plugin-api';
import { makeApiStandIns } from '@rbs/kernel';
import { createEngine, createTestClock } from '../src/index';
import type {
  Engine,
  EngineParts,
  EnginePlugin,
  RunMessage,
  RunParts,
  TestClock,
} from '../src/index';
import { testPlugin } from './test-plugin';

// A hand-built project: the blocks, and the stack tops in stack order.
export function makeProject(blocks: Record<BlockId, ProjectBlock>, tops: BlockId[]): Project {
  return {
    format: 1,
    id: 'test-project',
    title: 'Test',
    created: '2026-10-22T00:00:00Z',
    modified: '2026-10-22T00:00:00Z',
    app: 'test',
    plugins: [{ name: 'test', version: 1 }],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: tops.map((top, index) => ({ top, x: 0, y: index * 100 })),
    blocks,
  };
}

// Engine tests run through the real engine, so the api's own time stands still.
const STILL_TIME: PluginApi['time'] = {
  now: () => 0,
  toClockTime: (runTime) => runTime,
  runTimeNow: () => 0,
  startedAt: () => 0,
  isSkipped: () => false,
  provideClock: () => undefined,
  bookVisual: () => undefined,
};

// A plugin api for tests: it reads the project and gives the services handed in by name.
export function makeApi(project: () => Project, services: Record<string, object> = {}): PluginApi {
  return {
    ...makeApiStandIns(),
    services: {
      provide: () => undefined,
      get: <Service>(name: ServiceName<Service>): Service => {
        const service = services[name];
        if (service === undefined) throw new Error(`No service called ${name}`);
        // The test hands in the service it asks for by name.
        return service as Service;
      },
      find: () => undefined,
    },
    messages: { send: () => undefined, on: () => () => undefined },
    settings: { read: (setting) => setting.default, change: () => undefined },
    text: { find: (key) => key, pluginTitle: (plugin) => plugin, findOf: () => undefined },
    announce: () => undefined,
    notify: () => undefined,
    program: { read: project, apply: () => undefined, findSlotValues: () => [] },
    engine: {
      trigger: () => undefined,
      holdRunUntil: (ready) => ready.then(() => undefined),
      renderHeadless: () => Promise.reject(new Error('Engine tests render through the engine')),
      isRendering: () => false,
      status: () => 'stopped',
      listThreads: () => [],
      record: () => undefined,
    },
    time: STILL_TIME,
    assets: {
      store: () => Promise.reject(new Error('No assets here')),
      read: () => Promise.resolve(undefined),
    },
  };
}

// The parts a run needs, with the test plugin first and any extra plugins after it.
export function makeRunParts(
  project: Project | (() => Project),
  extraPlugins: EnginePlugin[] = [],
): RunParts & Pick<EngineParts, 'copyProgram'> {
  const readProject = typeof project === 'function' ? project : () => project;
  const plugins: EnginePlugin[] = [{ name: 'test', contents: testPlugin }, ...extraPlugins];
  const apiFor = () => makeApi(readProject);
  return { plugins, readProject, apiFor, copyProgram: () => apiFor().program };
}

export type LiveTest = { engine: Engine; clock: TestClock; messages: RunMessage[] };

export function makeLiveEngine(parts: ReturnType<typeof makeRunParts>): LiveTest {
  const clock = createTestClock();
  const messages: RunMessage[] = [];
  const engine = createEngine({
    ...parts,
    sendMessage: (message) => messages.push(message),
    clock,
    timer: clock,
  });
  return { engine, clock, messages };
}

// What each test.said message said, with the run time it was said at.
export function saidWithTimes(messages: readonly RunMessage[]): [unknown, number | undefined][] {
  return messages
    .filter((message) => message.name === 'test.said')
    .map((message) => [message.data, message.runTime]);
}

export function saidWords(messages: readonly RunMessage[]): unknown[] {
  return messages.filter((message) => message.name === 'test.said').map((message) => message.data);
}

// One thread: say "a", wait 0.2 s, say "b".
export const sayWaitSay = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 'a' }, next: 'a2' },
    a2: { name: 'test.wait', slots: { seconds: 0.2 }, next: 'a3' },
    a3: { name: 'test.say', slots: { words: 'b' } },
  },
  ['s1'],
);
