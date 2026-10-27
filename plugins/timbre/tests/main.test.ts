import { expect, test } from 'vitest';
import { startTimbre, timbreProject } from './start-timbre';

const FM = { name: 'timbre.fm-synth', slots: { modulation: 5 } };

// Messages arrive after the current step (03 §7).
const messagesDelivered = () => Promise.resolve();

test('opening a project adds each timbre block as a designed instrument of the sound service', async () => {
  const { kernel, calls } = await startTimbre(timbreProject('bell', [FM]));

  kernel.messages.send('program.opened', {});
  await messagesDelivered();

  expect(calls.registered.map(([name]) => name)).toEqual(['timbre.bell']);
  expect(calls.registered[0]?.[1]).toMatchObject({
    kind: 'designed-synth',
    design: { synth: { kind: 'fm', modulationIndex: 5 } },
  });
});

test('a change to the project adds the new design, and an unchanged one is not added again', async () => {
  const { kernel, calls, shown } = await startTimbre(timbreProject('bell', [FM]));

  kernel.messages.send('program.opened', {});
  await messagesDelivered();
  kernel.messages.send('program.changed', {});
  await messagesDelivered();
  shown.project = timbreProject('bell', [{ ...FM, slots: { modulation: 20 } }]);
  kernel.messages.send('program.changed', {});
  await messagesDelivered();

  expect(calls.registered).toHaveLength(2);
  expect(calls.registered.at(-1)?.[1]).toMatchObject({
    design: { synth: { modulationIndex: 20 } },
  });
});

test('before a run, every timbre instrument is added and loaded', async () => {
  const { kernel, calls } = await startTimbre(timbreProject('bell', [FM]));

  await kernel.plugins
    .find((plugin) => plugin.info.name === 'timbre')
    ?.contents.run?.prepare?.(kernel.apiFor('timbre'), { isHeadless: false });

  expect(calls.registered.map(([name]) => name)).toEqual(['timbre.bell']);
  expect(calls.loaded).toEqual([['timbre.bell']]);
});
