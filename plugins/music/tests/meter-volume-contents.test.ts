import { expect, test } from 'vitest';
import main from '../main';

// The Meter and Volume blocks.
const METER_VOLUME = [
  'pickup',
  'tempo-for',
  'on-strong-beat',
  'on-weak-beat',
  'free-time',
  'bar-count',
  'tempo',
  'beat-factor',
  'current-meter',
  'accent',
  'set-instrument-volume',
  'set-pan',
  'volume',
  'instrument-volume',
];

test('The rest of music meets the same rule in Step 4: the Meter and Volume blocks exist', () => {
  const names = (main.blocks ?? []).map((block) => block.name);

  expect(names).toEqual(expect.arrayContaining(METER_VOLUME));
});
