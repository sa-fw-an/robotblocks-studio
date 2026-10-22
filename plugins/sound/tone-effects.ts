import { Chorus, Distortion, Panner, Phaser, Tremolo } from 'tone';
import type { SoundEffect } from './services';

// Effect blocks count depth and amount from 0 to 100; Tone.js counts from 0 to 1.
const FULL_AMOUNT = 100;

/** One effect node that a voice plays through. A panner counts as one too. */
export type ToneEffect = Tremolo | Chorus | Phaser | Distortion | Panner;

/** Makes the effect node for one effect, starting its wobble at clock time `at`. */
export function makeToneEffect(effect: SoundEffect, at: number): ToneEffect {
  switch (effect.kind) {
    case 'tremolo':
      return new Tremolo(effect.rateHz, effect.depth / FULL_AMOUNT).start(at);
    case 'chorus':
      return new Chorus(effect.rateHz, effect.delayMs, effect.depth / FULL_AMOUNT).start(at);
    case 'phaser':
      return new Phaser(effect.rateHz, effect.octaves, effect.baseHz);
    case 'distortion':
      return new Distortion(effect.amount / FULL_AMOUNT);
  }
}

/** The panner a voice plays through last, if it has a pan. Pan comes from other plugins, so it is kept inside -100 to 100. */
export function makePanners(pan: number | undefined): Panner[] {
  if (pan === undefined) return [];
  const kept = Math.min(Math.max(pan, -FULL_AMOUNT), FULL_AMOUNT);
  return [new Panner(kept / FULL_AMOUNT)];
}
