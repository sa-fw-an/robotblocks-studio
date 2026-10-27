import { expect, test } from 'vitest';
import type { ProjectAsset } from '@rbs/plugin-api';
import {
  addSamplerStep,
  chooseFileStep,
  setSampleStep,
} from '../../../plugins/sampler/sampler-edits';
import { startTestBase } from './test-base';

const VOICE_FILE: ProjectAsset = {
  id: 'a1',
  name: 'voice.wav',
  type: 'audio/wav',
  size: 4,
  hash: 'hash-voice',
  file: 'assets/hash-voice.wav',
};

test('"Every tool that writes blocks undoes in one step": each Sampler tool action undoes in one step', async () => {
  const base = await startTestBase(['logic', 'music', 'tools', 'sampler']);
  const api = base.kernel.apiFor('sampler');
  api.program.apply(addSamplerStep(base.program.read()));
  const top = base.program.read().stacks[0]?.top ?? '';
  const actions = [
    () => chooseFileStep(base.program.read(), top, VOICE_FILE),
    () => setSampleStep(base.program.read(), top, { slot: 'pitch', value: 'G' }),
    () => setSampleStep(base.program.read(), top, { slot: 'name', value: 'my voice' }),
  ];

  for (const makeStep of actions) {
    const beforeAction = base.program.read();
    api.program.apply(makeStep());
    expect(base.program.read()).not.toEqual(beforeAction);
    base.program.undo();
    expect(base.program.read()).toEqual(beforeAction);
  }
});

test('choosing a sound file puts it in the project assets, and undo takes it out again', async () => {
  const base = await startTestBase(['logic', 'music', 'tools', 'sampler']);
  const api = base.kernel.apiFor('sampler');
  api.program.apply(addSamplerStep(base.program.read()));
  const top = base.program.read().stacks[0]?.top ?? '';

  api.program.apply(chooseFileStep(base.program.read(), top, VOICE_FILE));

  expect(base.program.read().assets).toEqual([VOICE_FILE]);
  base.program.undo();
  expect(base.program.read().assets).toEqual([]);
});
