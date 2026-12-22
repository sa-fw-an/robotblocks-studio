import { expect, test } from 'vitest';
import { isLinkVisit } from '../src/app/start-flow';

test('an address that names something to open is a visit by a link', () => {
  expect(isLinkVisit('?id=rain-song')).toBe(true);
  expect(isLinkVisit('?pseudo-languages')).toBe(false);
  expect(isLinkVisit('')).toBe(false);
});
