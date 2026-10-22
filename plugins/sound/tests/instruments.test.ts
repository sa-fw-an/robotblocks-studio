import { expect, test } from 'vitest';
import { BUILT_IN_INSTRUMENTS } from '../instruments';

test('only the sine instrument is a pure sine, so a low note on any other is heard on small speakers', () => {
  const pureSines = BUILT_IN_INSTRUMENTS.filter((instrument) => instrument.synth === 'sine');
  expect(pureSines.map((instrument) => instrument.name)).toEqual(['sine']);
});
