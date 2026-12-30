import { expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };

test('the export and the live recording have names that say how they differ', () => {
  expect(english.label).toBe('Stage video, made from the blocks (MP4)');
  expect(english.record.label).toBe('Record a live video');
});
