import { Chorus, Distortion, Panner, Phaser, Tremolo } from 'tone';
import type { SoundEffect } from './services';
import type { VoiceRequest } from './sound-output';

// Effect blocks count depth and amount from 0 to 100; Tone.js counts from 0 to 1.
const FULL_AMOUNT = 100;

type ToneEffect = Tremolo | Chorus | Phaser | Distortion | Panner;

// Makes the effect node for one effect, starting its wobble at clock time `at`.
function makeToneEffect(effect: SoundEffect, at: number): ToneEffect {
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

// Pan comes from other plugins, so it is kept inside -100 to 100.
function makePanners(pan: number | undefined): Panner[] {
  if (pan === undefined) return [];
  const kept = Math.min(Math.max(pan, -FULL_AMOUNT), FULL_AMOUNT);
  return [new Panner(kept / FULL_AMOUNT)];
}

/** The effect nodes a voice plays through, in the booking's order, then its panner if it has a pan. */
export function makeVoiceEffects(request: VoiceRequest): ToneEffect[] {
  const effects = (request.effects ?? []).map((effect) => makeToneEffect(effect, request.at));
  return [...effects, ...makePanners(request.pan)];
}
