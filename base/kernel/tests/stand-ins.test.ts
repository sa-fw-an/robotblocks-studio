import type { PluginApi } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeApiStandIns, makeCtxStandIns, makeToolWindowStandIn } from '../src/index';

test('the api stand-in throws when a test uses a part it did not swap', () => {
  const api = makeApiStandIns();

  expect(() => api.program.read()).toThrow('stand-in');
});

test('the api stand-in has no server, as with no upper layers', () => {
  expect(makeApiStandIns().server.address()).toBeNull();
});

test('a swapped part of the api stand-in is used', () => {
  const said: string[] = [];
  const api: PluginApi = { ...makeApiStandIns(), announce: (key) => said.push(key) };

  api.announce('hello');

  expect(said).toEqual(['hello']);
});

test('the ctx stand-in runs on thread 1 of stack s1, outside any runStack', () => {
  const ctx = makeCtxStandIns();

  expect([ctx.thread.id, ctx.thread.stack, ctx.stackDepth]).toEqual([1, 's1', 0]);
  expect(() => ctx.now()).toThrow('stand-in');
});

test('the tool window stand-in is opened from no block, with nothing kept', () => {
  const toolWindow = makeToolWindowStandIn();

  expect([toolWindow.openedFrom, toolWindow.saved, toolWindow.savedWork]).toEqual([
    undefined,
    undefined,
    undefined,
  ]);
});
