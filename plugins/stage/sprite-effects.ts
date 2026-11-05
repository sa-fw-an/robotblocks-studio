import type { StageStartedEffect } from './services';

// At its fullest, `grow` makes a sprite this much bigger: 0.2 is 1.2 times its size.
const MOST_GROWTH = 0.2;
// At its fullest, a `grow` with reduced motion adds a copy of the sprite this see-through on top, lighting it up instead.
const MOST_BRIGHTNESS = 0.45;
// In stage units: how far `rise` floats a sprite up by its end.
const RISE_DISTANCE = 30;

/** How an effect changes a sprite at one moment: its size times `scale`, `lift` stage units up, its `opacity`, and a lighter copy on top `glow` see-through. */
export type EffectLook = { scale: number; lift: number; opacity: number; glow: number };

const NO_CHANGE: EffectLook = { scale: 1, lift: 0, opacity: 1, glow: 0 };

/** How far through an effect a run time is: 0 at its start, 1 at its end and after. */
function progressAt(started: StageStartedEffect, runTime: number): number {
  const progress = (runTime - started.startedAt) / started.effect.seconds;
  return Math.min(1, Math.max(0, progress));
}

/** True while an effect still changes its sprite at this run time. */
export function isEffectRunning(started: StageStartedEffect, runTime: number): boolean {
  return progressAt(started, runTime) < 1;
}

// `grow` swells up and back down along half a sine wave, so it starts and ends with no jump.
/** How a sprite looks at this run time under its effect, on a screen that may reduce motion. With no effect it looks as booked. */
export function effectLookAt(
  started: StageStartedEffect | undefined,
  runTime: number,
  isMotionReduced: boolean,
): EffectLook {
  if (started === undefined) return NO_CHANGE;
  const progress = progressAt(started, runTime);
  // In floating point the sine of a whole half turn is a tiny bit above 0, so an ended effect is set to 0.
  const swell = progress < 1 ? Math.sin(Math.PI * progress) : 0;
  switch (started.effect.kind) {
    case 'grow':
      if (isMotionReduced) return { ...NO_CHANGE, glow: MOST_BRIGHTNESS * swell };
      return { ...NO_CHANGE, scale: 1 + MOST_GROWTH * swell };
    case 'rise':
      if (isMotionReduced) return { ...NO_CHANGE, opacity: 0 };
      return { ...NO_CHANGE, lift: RISE_DISTANCE * progress, opacity: 1 - progress };
  }
}
