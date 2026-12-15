import { makeCtxStandIns } from '@rbs/kernel';
import type { AnySlotValues, BlockDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import customSampleBlock from '../blocks/custom-sample';
import { samplerProject, startSampler } from './start-sampler';

const CLICK = {
  name: 'sampler.custom-sample',
  slots: { file: { asset: 'a1' }, pitch: 'G', octave: 5 },
};

// The custom-sample block uses nothing from its ctx.
function runCustomSample(slots: AnySlotValues): unknown {
  const block: BlockDefinition = customSampleBlock;
  if (block.shape === 'start' || block.run === undefined) throw new Error('it has no run');
  return block.run(makeCtxStandIns(), slots);
}

test('custom sample gives the instrument of its sound file at its pitch, for set instrument', () => {
  expect(runCustomSample(CLICK.slots)).toBe('sampler.file-a1-G5');
});

test('before a run, a custom sample’s file is added as a sampled instrument recorded at its pitch', async () => {
  const { kernel, calls } = await startSampler(samplerProject([CLICK]));

  await kernel.plugins
    .find((plugin) => plugin.info.name === 'sampler')
    ?.contents.run?.prepare?.(kernel.apiFor('sampler'), { isHeadless: false });

  const [name, source] = calls.registered[0] ?? [];
  expect(name).toBe('sampler.file-a1-G5');
  expect(source).toMatchObject({ kind: 'sample', recordings: [{ note: 'G5' }] });
  expect(calls.loaded).toEqual([['sampler.file-a1-G5']]);
});
