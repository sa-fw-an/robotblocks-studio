import type { Clock, PluginApi, Project, ServiceName } from '@rbs/plugin-api';
import { beforeEach, expect, test, vi } from 'vitest';
import plugin from '../main';
import type { SoundCheckService } from '../sound-service';
import { makeFakeOutput, makeFakeTime, TONE } from './fakes';

const fake = makeFakeOutput();
vi.mock('../tone-output', () => ({ makeToneOutput: () => fake.output }));

function makeFakeApi() {
  const provided = new Map<string, object>();
  const clocks: Clock[] = [];
  const { time } = makeFakeTime(0);
  const api: PluginApi = {
    services: {
      provide: (name, service) => provided.set(name, service),
      get: <Service>(name: ServiceName<Service>): Service => {
        const service = provided.get(name);
        if (service === undefined) throw new Error(`No service called ${name}`);
        // The test hands back the service the plugin provided under that name.
        return service as Service;
      },
      find: vi.fn(),
    },
    messages: { send: vi.fn(), on: vi.fn() },
    settings: { read: (setting) => setting.default },
    text: { find: (key) => key },
    program: { read: vi.fn<() => Project>(), apply: vi.fn(), findSlotValues: vi.fn() },
    engine: { trigger: vi.fn(), holdRunUntil: vi.fn() },
    time: { ...time, provideClock: (clock) => clocks.push(clock) },
  };
  return { api, provided, clocks };
}

function isSoundService(service: object | undefined): service is SoundCheckService {
  return service !== undefined && 'play' in service && 'silence' in service;
}

beforeEach(() => {
  fake.events.length = 0;
  vi.stubGlobal('window', new EventTarget());
});

test('"the sound plugin swaps in the audio clock"', async () => {
  const { api, clocks } = makeFakeApi();
  await plugin.start?.(api);
  expect(clocks).toEqual([fake.output]);
});

test('start provides the sound service, which books on the audio output', async () => {
  const { api, provided } = makeFakeApi();
  await plugin.start?.(api);
  const sound = provided.get('sound');
  if (!isSoundService(sound)) throw new Error('no sound service');
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 1, length: 0.5 });
  expect(fake.events).toEqual([{ kind: 'start', voice: 0, hz: 440, at: 1, length: 0.5 }]);
});

test('pressing Stop silences every sound', async () => {
  const { api } = makeFakeApi();
  await plugin.start?.(api);
  plugin.run?.stopped?.(api);
  expect(fake.events).toEqual([{ kind: 'silence' }]);
});

test('the first click on the page asks the browser to start sound', async () => {
  const { api } = makeFakeApi();
  await plugin.start?.(api);
  window.dispatchEvent(new Event('click'));
  expect(fake.events).toEqual([{ kind: 'unlock' }]);
});

test('switching the plugin off stops listening for clicks and lets go of the audio output', async () => {
  const { api } = makeFakeApi();
  await plugin.start?.(api);
  plugin.stop?.();
  window.dispatchEvent(new Event('click'));
  expect(fake.events).toEqual([{ kind: 'dispose' }]);
});
