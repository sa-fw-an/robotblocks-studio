import { definePlugin } from '@rbs/plugin-api';
import type { PlainValue, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { makePlugin, messagesDelivered, startTestPlugins } from './test-plugins';

const bellPlugin = makePlugin('bell', { contents: { messages: ['rang', 'chimed'] } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function startBellAndListener() {
  const catalog = [bellPlugin, makePlugin('clock', { needs: ['bell'] })];
  const kernel = await startTestPlugins(catalog, ['clock']);
  const heard: SentMessage[] = [];
  kernel.apiFor('clock').messages.on('bell.rang', (message) => heard.push(message));
  return { bell: kernel.apiFor('bell'), heard, kernel };
}

test('a plugin that needs the sender hears its messages, in the order sent', async () => {
  const { bell, heard } = await startBellAndListener();

  bell.messages.send('bell.rang', 1);
  bell.messages.send('bell.rang', 2);
  await messagesDelivered();

  expect(heard.map((message) => message.data)).toEqual([1, 2]);
});

test('a message is delivered after the sender finishes its current step', async () => {
  const { bell, heard } = await startBellAndListener();

  bell.messages.send('bell.rang', 1);

  expect(heard).toEqual([]);
});

test('message data reaches listeners frozen', async () => {
  const { bell, heard } = await startBellAndListener();

  bell.messages.send('bell.rang', { times: [1, 2] });
  await messagesDelivered();

  expect(Object.isFrozen(heard[0]?.data)).toBe(true);
});

test('only the owner of a topic can send its messages', async () => {
  const { kernel } = await startBellAndListener();

  expect(() => {
    kernel.apiFor('clock').messages.send('bell.rang', null);
  }).toThrow(`clock can't send "bell.rang"`);
});

test('a plugin can only send messages it lists in messages', async () => {
  const { bell } = await startBellAndListener();

  expect(() => {
    bell.messages.send('bell.cracked', null);
  }).toThrow(`bell can't send "bell.cracked"`);
});

test("a plugin can't listen to a plugin that is not in its needs", async () => {
  const kernel = await startTestPlugins([bellPlugin, makePlugin('clock')], ['bell', 'clock']);

  expect(() => {
    kernel.apiFor('clock').messages.on('bell.rang', () => undefined);
  }).toThrow(`clock can't listen to "bell.rang"`);
});

test("any plugin can listen to the base's messages", async () => {
  const heard: string[] = [];
  const listener = definePlugin({
    start(api) {
      api.messages.on('plugins.ready', (message) => heard.push(message.name));
    },
  });

  await startTestPlugins([makePlugin('clock', { contents: listener })], ['clock']);
  await messagesDelivered();

  expect(heard).toEqual(['plugins.ready']);
});

test('a listener that throws is skipped and reported, and the others still hear', async () => {
  const errors: Error[] = [];
  const kernel = await startTestPlugins([], [], (error) => errors.push(error));
  const heard: PlainValue[] = [];
  kernel.messages.on('run.started', () => {
    throw new Error('broken on purpose');
  });
  kernel.messages.on('run.started', (message) => heard.push(message.data));

  kernel.messages.send('run.started', 1);
  await messagesDelivered();

  expect(heard).toEqual([1]);
  expect(errors.map((error) => error.message)).toEqual(['the base failed on run.started']);
});

test('messages still arrive after reporting an error threw', async () => {
  const deliveries: (() => void)[] = [];
  vi.stubGlobal('queueMicrotask', (deliver: () => void) => deliveries.push(deliver));
  const kernel = await startTestPlugins([], []);
  const heard: string[] = [];
  kernel.messages.on('run.started', () => {
    throw new Error('broken on purpose');
  });
  kernel.messages.on('run.stopped', (message) => heard.push(message.name));
  // Delivers plugins.ready, which the Kernel sends when start is done.
  deliveries.shift()?.();

  kernel.messages.send('run.started', null);
  expect(deliveries.shift()).toThrow('the base failed on run.started');
  kernel.messages.send('run.stopped', null);
  deliveries.shift()?.();

  expect(heard).toEqual(['run.stopped']);
});

test('a listener that keeps sending what it hears is stopped by the limit', async () => {
  const errors: Error[] = [];
  const kernel = await startTestPlugins([], [], (error) => errors.push(error));
  kernel.messages.on('run.started', () => {
    kernel.messages.send('run.started', null);
  });

  kernel.messages.send('run.started', null);
  await messagesDelivered();

  expect(errors.map((error) => error.message)).toEqual(['Over 1000 messages in a row: dropped']);
});

test('many messages sent from outside delivery all arrive: only echoes count toward the limit', async () => {
  const errors: Error[] = [];
  const kernel = await startTestPlugins([], [], (error) => errors.push(error));
  const heard: PlainValue[] = [];
  kernel.messages.on('run.started', (message) => heard.push(message.data));

  for (let count = 0; count < 2000; count++) kernel.messages.send('run.started', count);
  await messagesDelivered();

  expect(heard).toHaveLength(2000);
  expect(errors).toEqual([]);
});

test('a stopped plugin hears nothing more', async () => {
  const heard: string[] = [];
  const listener = definePlugin({
    start(api) {
      api.messages.on('run.started', (message) => heard.push(message.name));
    },
  });
  const kernel = await startTestPlugins([makePlugin('clock', { contents: listener })], ['clock']);

  kernel.stopPlugins();
  kernel.messages.send('run.started', null);
  await messagesDelivered();

  expect(heard).toEqual([]);
});

test('a message sent from a run reaches listeners with its run time', async () => {
  const { kernel, heard } = await startBellAndListener();

  kernel.messages.sendFromRun({ name: 'bell.rang', data: 1, runTime: 0.5 });
  await messagesDelivered();

  expect(heard).toEqual([{ name: 'bell.rang', data: 1, runTime: 0.5 }]);
});

test('a plugin stops hearing a message after it calls the function on gave back', async () => {
  const { bell, kernel } = await startBellAndListener();
  const heard: PlainValue[] = [];
  const stopListening = kernel
    .apiFor('clock')
    .messages.on('bell.rang', (message) => heard.push(message.data));

  bell.messages.send('bell.rang', 1);
  await messagesDelivered();
  stopListening();
  bell.messages.send('bell.rang', 2);
  await messagesDelivered();

  expect(heard).toEqual([1]);
});

test('a message nobody listens to is not copied or queued', async () => {
  const { kernel } = await startBellAndListener();
  const copy = vi.spyOn(globalThis, 'structuredClone');

  kernel.apiFor('bell').messages.send('bell.chimed', 1);

  expect(copy).not.toHaveBeenCalled();
});
