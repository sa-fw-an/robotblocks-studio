import { expect, test } from 'vitest';
import { gridPlace } from '../src/editor/workspace-grid';

test('the dot grid moves with the blocks when the workspace is scrolled', () => {
  expect(gridPlace({ x: 30, y: -12, zoom: 1 }).backgroundPosition).toBe('30px -12px');
});

test('the dots draw closer together when the workspace zooms out', () => {
  expect(gridPlace({ x: 0, y: 0, zoom: 0.5 }).backgroundSize).toBe('12px 12px');
});
