// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { showTemperament } from './show-temperament';
import { pick } from './temperament-picks';

// The circle drawn 280 px wide, so its middle is at (140, 140).
beforeEach(() => {
  vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 280, 280),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function showStep() {
  const record = await showTemperament(undefined, ['1/1', '9/8', '5/4']);
  pick('Temperament', 'custom');
  const dot = screen.getByRole('slider', { name: 'Cents of step 1 on the circle' });
  const start = dot.getAttribute('cx');
  fireEvent.pointerDown(dot, { pointerId: 1, clientX: 220, clientY: 95 });
  return { record, dot, start };
}

test('a click that moves one pixel plays the step and does not change it', async () => {
  const { record, dot } = await showStep();

  fireEvent.pointerMove(dot, { pointerId: 1, clientX: 221, clientY: 95 });
  fireEvent.pointerUp(dot, { pointerId: 1 });
  fireEvent.click(dot);

  expect(record.applied).toEqual([]);
  expect(record.played).toHaveLength(1);
});

test('a real drag moves the step once, when it is let go', async () => {
  const { record, dot } = await showStep();

  fireEvent.pointerMove(dot, { pointerId: 1, clientX: 225, clientY: 110 });
  fireEvent.pointerMove(dot, { pointerId: 1, clientX: 228, clientY: 120 });
  fireEvent.pointerUp(dot, { pointerId: 1 });

  expect(record.applied).toHaveLength(1);
});

test('a drag the browser takes over puts the dot back', async () => {
  const { record, dot, start } = await showStep();
  fireEvent.pointerMove(dot, { pointerId: 1, clientX: 228, clientY: 120 });
  expect(dot.getAttribute('cx')).not.toBe(start);

  fireEvent.pointerCancel(dot, { pointerId: 1 });

  expect(dot.getAttribute('cx')).toBe(start);
  expect(record.applied).toEqual([]);
});
