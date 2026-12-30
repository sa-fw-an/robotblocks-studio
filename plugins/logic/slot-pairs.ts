import type { SlotDefinitions } from '@rbs/plugin-api';

// Fraction slots keep + − × ÷ exact, so 1/3 stays 1/3.
const NUMBER_PICKS = ['1/4', '1/2', 1, 2, 10];

export const TWO_FRACTIONS = {
  left: { type: 'fraction', default: 1, quickPicks: NUMBER_PICKS },
  right: { type: 'fraction', default: 1, quickPicks: NUMBER_PICKS },
} satisfies SlotDefinitions;

export const TWO_NUMBERS = {
  left: { type: 'number', default: 0 },
  right: { type: 'number', default: 0 },
} satisfies SlotDefinitions;

export const TWO_WHOLE_NUMBERS = {
  left: { type: 'number', default: 4, rules: { whole: true } },
  right: { type: 'number', default: 6, rules: { whole: true } },
} satisfies SlotDefinitions;

export const TWO_YES_NOS = {
  left: { type: 'yes-no', default: false },
  right: { type: 'yes-no', default: false },
} satisfies SlotDefinitions;

export const TWO_ANYTHINGS = {
  left: { type: 'anything', default: 0 },
  right: { type: 'anything', default: 0 },
} satisfies SlotDefinitions;
