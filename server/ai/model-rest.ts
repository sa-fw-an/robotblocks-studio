import type { AiProvider } from './ai-config.ts';

// A model that can't answer rests this long, then twice as long each time it still can't, up to the longest.
// So a quota used up for the day costs one lost ask an hour, and one busy minute is soon forgotten.
const FIRST_REST_MS = 60_000;
const LONGEST_REST_MS = 60 * 60_000;

type Rest = { until: number; nextMs: number };

// Kept for each server's own models, so two servers in one process don't share a rest.
const rests = new WeakMap<AiProvider, Rest>();

/** True while a model rests, so the others are asked before it. */
export function isResting(provider: AiProvider): boolean {
  return Date.now() < (rests.get(provider)?.until ?? 0);
}

/** Lets a model rest, after it could not answer. */
export function startRest(provider: AiProvider): void {
  const restMs = rests.get(provider)?.nextMs ?? FIRST_REST_MS;
  rests.set(provider, {
    until: Date.now() + restMs,
    nextMs: Math.min(restMs * 2, LONGEST_REST_MS),
  });
}

/** Forgets the rest, once the model has answered again. */
export function endRest(provider: AiProvider): void {
  rests.delete(provider);
}
