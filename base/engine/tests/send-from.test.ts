import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { BlockCtx, PluginApi } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeApi, makeProject, makeRunParts } from './test-program';

type ReportService = { report(ctx: BlockCtx): void };

const reporterPlugin = definePlugin({ messages: ['reported'] });

const callerPlugin = definePlugin({
  blocks: [
    defineBlock({
      name: 'call',
      palette: 'caller',
      shape: 'command',
      run(ctx) {
        ctx.service<ReportService>('reporter').report(ctx);
      },
    }),
  ],
});

const project = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.wait', slots: { seconds: 2 }, next: 'a2' },
    a2: { name: 'caller.call' },
  },
  ['s1'],
);

// Each plugin gets its own api object, as the Kernel makes them.
function runWithReporter(sender: 'reporter' | 'caller') {
  const reporterApi: PluginApi = makeApi(() => project);
  const reportService: ReportService = {
    report(ctx) {
      ctx.sendFrom(sender === 'reporter' ? reporterApi : otherApi, 'reporter.reported', 1);
    },
  };
  const otherApi = makeApi(() => project, { reporter: reportService });
  const parts = makeRunParts(project, [
    { name: 'reporter', contents: reporterPlugin },
    { name: 'caller', contents: callerPlugin },
  ]);
  const apiFor = (plugin: string) => (plugin === 'reporter' ? reporterApi : otherApi);
  return runHeadless({ ...parts, apiFor }, { seed: 1 });
}

test("a service sends its own message on the calling block's thread, at that thread's time", async () => {
  const result = await runWithReporter('reporter');

  const reported = result.messages.find((message) => message.name === 'reporter.reported');
  expect(result.errors).toEqual([]);
  expect(reported).toMatchObject({ sender: 'reporter', runTime: 2, thread: 1, data: 1 });
});

test('sendFrom still lets only the owner of a message send it', async () => {
  const result = await runWithReporter('caller');

  expect(result.errors).toHaveLength(1);
  expect(result.messages.some((message) => message.name === 'reporter.reported')).toBe(false);
});
