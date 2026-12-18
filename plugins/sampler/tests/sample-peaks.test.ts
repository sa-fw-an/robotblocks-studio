import { expect, test } from 'vitest';
import { samplePeaks } from '../sample-peaks';

test('each bar of the waveform is the loudest sample in its part, either way from zero', () => {
  const samples = new Float32Array([0.1, -0.5, 0.2, 0.3, 0, -0.9, 0.4, 0.2]);

  expect(samplePeaks(samples, 4)).toEqual([
    0.5, 0.30000001192092896, 0.8999999761581421, 0.4000000059604645,
  ]);
});
