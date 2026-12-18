/** The loudest sample in each of `bars` equal parts of the sound, 0 to 1, for drawing its waveform. */
export function samplePeaks(samples: Float32Array, bars: number): number[] {
  const size = Math.max(1, Math.floor(samples.length / bars));
  return Array.from({ length: bars }, (_unused, bar) => {
    let loudest = 0;
    for (let index = bar * size; index < Math.min(samples.length, (bar + 1) * size); index++) {
      loudest = Math.max(loudest, Math.abs(samples[index] ?? 0));
    }
    return Math.min(1, loudest);
  });
}
