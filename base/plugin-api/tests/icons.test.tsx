import { expect, test } from 'vitest';
import { isIconName } from '../src/icons';

test('a name that is not drawn is not an icon', () => {
  expect(isIconName('rocket')).toBe(false);
});
