import type { AiConfig } from './ai-config.ts';

// A model that can't answer rests this long, then twice as long each time it still can't, up to the longest.
// So a quota used up for the day costs one lost ask an hour, and one busy minute is soon forgotten.
const FIRST_REST_MS = 60_000;
const LONGEST_REST_MS = 60 * 60_000;

type Rest = { until: number; nextMs: number };

// Kept for each server's own settings, so two servers in one process don't share a rest.
const rests = new WeakMap<AiConfig, Rest>();

/** True while the first model rests, so the backup is asked before it. */
export function isResting(config: AiConfig): boolean {
  return Date.now() < (rests.get(config)?.until ?? 0);
}

/** Lets the first model rest, after it could not answer. */
export function startRest(config: AiConfig): void {
  const restMs = rests.get(config)?.nextMs ?? FIRST_REST_MS;
  rests.set(config, {
    until: Date.now() + restMs,
    nextMs: Math.min(restMs * 2, LONGEST_REST_MS),
  });
}

/** Forgets the rest, once the first model has answered again. */
export function endRest(config: AiConfig): void {
  rests.delete(config);
}
