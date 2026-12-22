// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { showSlider } from './show-slider';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const HERTZ_440: FoundBlock = { id: 'b1', block: { name: 'music.hertz', slots: { hz: 440 } } };

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

// Records one drag from 440 to 500 Hz. At 120 beats a minute a sixteenth is 125 ms.
function recordADrag(): void {
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const slider = screen.getByRole('slider', { name: 'Slider 1' });
  press('Record');
  fireEvent.pointerDown(slider);
  now += 125;
  fireEvent.change(slider, { target: { value: '500' } });
  now += 125;
  fireEvent.pointerUp(slider);
  press('Stop recording');
}

const STEPS = [
  { hz: 440, sixteenths: 1 },
  { hz: 500, sixteenths: 1 },
];

test('a recorded drag is kept in the project and comes back', async () => {
  const record = await showSlider([HERTZ_440]);

  recordADrag();
  expect(record.kept.at(-1)).toMatchObject({ recording: STEPS });
  cleanup();
  await showSlider([HERTZ_440], record.kept.at(-1));

  expect(screen.getByRole('region', { name: 'Recorded slides' })).toBeTruthy();
});

test('the recording becomes blocks, and after another recording Update blocks writes over them', async () => {
  const record = await showSlider([HERTZ_440]);
  recordADrag();

  press('Make blocks');
  expect(record.written[0]?.[0]?.name).toBe('music.glide');
  recordADrag();
  press('Update blocks');

  expect(record.writtenOver).toEqual([[], ['new1']]);
  expect(screen.getByRole('status').textContent).toContain('Updated the blocks');
});

test('Delete takes the recording away', async () => {
  await showSlider([HERTZ_440]);
  recordADrag();
  const recording = screen.getByRole('region', { name: 'Recorded slides' });

  fireEvent.click(within(recording).getByRole('button', { name: 'Delete' }));

  expect(screen.queryByRole('region', { name: 'Recorded slides' })).toBeNull();
});
