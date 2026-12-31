import { Oscillator } from 'tone';

// The sample rate the waves Tone keeps were made at.
let keptRate: number | undefined;

/** Call it before making a voice. Tone keeps each wave it makes, but one made at another sample rate, like live play's in an export, sounds off pitch. */
export function forgetWavesOfOtherRates(sampleRate: number): void {
  if (sampleRate === keptRate) return;
  keptRate = sampleRate;
  // Tone has no public way to empty its cache.
  Reflect.set(Oscillator, '_periodicWaveCache', []);
}
