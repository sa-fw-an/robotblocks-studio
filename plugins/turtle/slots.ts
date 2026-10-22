import type { SlotDefinition } from '@rbs/plugin-api';

// Angles use the number slot, with the common angles as quick picks (11 §5.3).
const ANGLE_QUICK_PICKS = [30, 45, 60, 90, 120, 180];

/** A slot for a number of degrees, with this default. */
export function angleSlot(degrees: number) {
  return {
    type: 'number',
    default: degrees,
    quickPicks: ANGLE_QUICK_PICKS,
  } satisfies SlotDefinition;
}

/** A slot for one of the pen's 0 to 100 numbers. A plugged value outside is clamped (11 §9). */
export function percentSlot(percent: number) {
  return {
    type: 'number',
    default: percent,
    rules: { min: 0, max: 100 },
    quickPicks: [0, 25, 50, 75, 100],
    whenBroken: 'fix',
  } satisfies SlotDefinition;
}
