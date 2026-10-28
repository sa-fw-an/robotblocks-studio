import { expect, test } from 'vitest';
import start from '../blocks/start';

test('start keeps its released name slot, but it is optional, so an empty name is not drawn', () => {
  expect(start.slots).toEqual({ name: { type: 'text', default: '', optional: true } });
});
