import type { SlotDefinition } from '@rbs/plugin-api';

/** A slot for how strong an effect is, 0 to 100, as v3's tremolo, chorus and distortion blocks have. */
export function strengthSlot(strength: number) {
  return {
    type: 'number',
    default: strength,
    rules: { min: 0, max: 100 },
    quickPicks: [10, 25, 50, 75, 100],
    whenBroken: 'fix',
  } satisfies SlotDefinition;
}

/** A slot for how many times a second an effect wobbles. */
export function rateSlot(rateHz: number) {
  return {
    type: 'number',
    default: rateHz,
    rules: { more: 0 },
    quickPicks: [0.5, 1, 5, 10],
  } satisfies SlotDefinition;
}
