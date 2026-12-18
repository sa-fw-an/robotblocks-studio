import { expect, test } from 'vitest';
import { toggleBreakpoint } from '../breakpoints';

const CODE = `async function stack1(mouse) {
  await mouse.forward(100);
  await mouse.right(90);
  for (let i = 0; i < 4; i++) {
  }
}`;

test('a line that ends with ; or { takes a breakpoint, and a second press takes it away', () => {
  const added = toggleBreakpoint(CODE, 2, new Set());
  expect([...added.breakpoints]).toEqual([2]);

  expect([...toggleBreakpoint(CODE, 2, added.breakpoints).breakpoints]).toEqual([]);
});

test('a line ending in } takes no breakpoint', () => {
  expect(toggleBreakpoint(CODE, 5, new Set()).problem).toBe('breakpoints.notStatement');
});

test('a breakpoint right next to another is refused', () => {
  const result = toggleBreakpoint(CODE, 3, new Set([2]));

  expect(result.problem).toBe('breakpoints.nextToAnother');
  expect([...result.breakpoints]).toEqual([2]);
});
