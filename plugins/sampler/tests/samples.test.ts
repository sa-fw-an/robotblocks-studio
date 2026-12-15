import { afterEach, expect, test, vi } from 'vitest';
import { centerHz } from '../center-pitch';
import { readSamples } from '../read-samples';
import { samplerProject, startSampler, VOICE_FILE } from './start-sampler';

const VOICE = {
  name: 'sampler.sample-instrument',
  slots: { name: 'My Voice', file: { asset: 'a1' }, pitch: 'A', octave: 3 },
};

afterEach(() => {
  vi.restoreAllMocks();
});

// Messages arrive after the current step, and reading a file's bytes takes one more.
async function settle(): Promise<void> {
  for (let step = 0; step < 5; step += 1) await Promise.resolve();
}

test('a sample-instrument block names its instrument, its file and the pitch it was recorded at', () => {
  const [sample] = readSamples(samplerProject([VOICE]));

  expect(sample).toEqual({
    instrument: 'sampler.my-voice',
    name: 'My Voice',
    asset: VOICE_FILE,
    pitch: 'A',
    octave: 3,
    cents: 0,
  });
});

test('a new sample-instrument block has no file yet, and is recorded at C4', () => {
  const [sample] = readSamples(samplerProject([{ name: 'sampler.sample-instrument' }]));

  expect(sample).toMatchObject({
    instrument: 'sampler.sample',
    asset: undefined,
    pitch: 'C',
    octave: 4,
  });
});

test('a sample pitch is in equal temperament: A4 is 440 Hz and C4 middle C', () => {
  expect(centerHz('A', 4)).toBe(440);
  expect(centerHz('C', 4)).toBeCloseTo(261.63, 2);
  expect(centerHz('F#', 5)).toBeCloseTo(739.99, 2);
});

test('opening a project adds each sample as a sampled instrument, recorded at its pitch', async () => {
  const { kernel, calls } = await startSampler(samplerProject([VOICE]));

  kernel.messages.send('program.opened', {});
  await settle();

  const [name, source] = calls.registered[0] ?? [];
  expect(calls.registered).toHaveLength(1);
  expect(name).toBe('sampler.my-voice');
  expect(source).toMatchObject({ kind: 'sample', recordings: [{ note: 'A3' }] });
  // The sound service fetches the file's bytes from an address made in this page.
  expect(source?.kind === 'sample' && source.recordings[0]?.url.startsWith('blob:')).toBe(true);
});

test("the sample's cents are saved with its recording, so every note plays it tuned", async () => {
  const tuned = { ...VOICE, slots: { ...VOICE.slots, cents: -20 } };
  const { kernel, calls } = await startSampler(samplerProject([tuned]));

  kernel.messages.send('program.opened', {});
  await settle();

  const [, source] = calls.registered[0] ?? [];
  expect(source).toMatchObject({ recordings: [{ note: 'A3', cents: -20 }] });
});

test('a sample with no file adds no instrument, so it plays the simple synth', async () => {
  const { kernel, calls } = await startSampler(
    samplerProject([{ name: 'sampler.sample-instrument' }]),
  );

  kernel.messages.send('program.opened', {});
  await settle();

  expect(calls.registered).toEqual([]);
});

test('before a run, every sample is added and loaded', async () => {
  const { kernel, calls } = await startSampler(samplerProject([VOICE]));

  await kernel.plugins
    .find((plugin) => plugin.info.name === 'sampler')
    ?.contents.run?.prepare?.(kernel.apiFor('sampler'), { isHeadless: false });

  expect(calls.registered.map(([name]) => name)).toEqual(['sampler.my-voice']);
  expect(calls.loaded).toEqual([['sampler.my-voice']]);
});

test("opening another project lets go of the last project's file addresses", async () => {
  const revoke = vi.spyOn(URL, 'revokeObjectURL');
  const { kernel, calls } = await startSampler(samplerProject([VOICE]));
  kernel.messages.send('program.opened', {});
  await settle();
  const [, source] = calls.registered[0] ?? [];
  const firstUrl = source?.kind === 'sample' ? source.recordings[0]?.url : undefined;

  kernel.messages.send('program.opened', {});
  await settle();

  expect(revoke).toHaveBeenCalledWith(firstUrl);
});

test('stopping the plugin lets go of its file addresses', async () => {
  const revoke = vi.spyOn(URL, 'revokeObjectURL');
  const { kernel, calls } = await startSampler(samplerProject([VOICE]));
  kernel.messages.send('program.opened', {});
  await settle();
  const [, source] = calls.registered[0] ?? [];

  kernel.stopPlugins();

  expect(revoke).toHaveBeenCalledWith(source?.kind === 'sample' ? source.recordings[0]?.url : '');
});
