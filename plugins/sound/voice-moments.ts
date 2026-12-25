import { findVoicePitch } from './find-pitch';
import type { VoiceMoment } from './services';

// How far apart the moments of a followed voice are.
const MOMENT_SECONDS = 0.02;
// The pitch is found in a stretch this long: a few waves of a deep voice.
const PITCH_SECONDS = 0.044;
// Every other sample is enough for a voice or a whistle, and takes a quarter of the time.
const SAMPLE_STEP = 2;

function rootMeanSquare(wave: Float32Array): number {
  return Math.sqrt(wave.reduce((sum, sample) => sum + sample * sample, 0) / wave.length);
}

function everyOther(wave: Float32Array): Float32Array {
  const result = new Float32Array(Math.floor(wave.length / SAMPLE_STEP));
  for (let index = 0; index < result.length; index += 1) {
    result[index] = wave[index * SAMPLE_STEP] ?? 0;
  }
  return result;
}

function readMoment(wave: Float32Array, sampleRate: number, at: number): VoiceMoment {
  // The level is read from the middle only, so a short dip between two notes shows.
  const levelHalf = Math.round((MOMENT_SECONDS * sampleRate) / 2);
  const middle = Math.round(wave.length / 2);
  return {
    at,
    level: rootMeanSquare(wave.subarray(middle - levelHalf, middle + levelHalf)),
    hz: findVoicePitch(everyOther(wave), sampleRate / SAMPLE_STEP) ?? 0,
  };
}

/** Reads the moments up to `now` seconds that come after the last ones read. `latest` holds the newest samples, ending at `now`. */
export function makeMomentReader(sampleRate: number) {
  const pitchSamples = Math.round(PITCH_SECONDS * sampleRate);
  let nextMoment = 0;
  return (latest: Float32Array, now: number): VoiceMoment[] => {
    const moments: VoiceMoment[] = [];
    const firstSample = Math.round(now * sampleRate) - latest.length;
    for (; ; nextMoment += 1) {
      const at = nextMoment * MOMENT_SECONDS;
      const start = Math.round((at - PITCH_SECONDS / 2) * sampleRate) - firstSample;
      if (start + pitchSamples > latest.length) return moments;
      // A page that was busy for too long has lost these samples, so there is a hole here.
      if (start < 0) continue;
      moments.push(readMoment(latest.subarray(start, start + pitchSamples), sampleRate, at));
    }
  };
}
