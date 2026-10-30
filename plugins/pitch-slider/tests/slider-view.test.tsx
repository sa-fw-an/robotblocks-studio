// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { showSlider, TEMPO } from './show-slider';

afterEach(cleanup);

const HERTZ_440: FoundBlock = { id: 'b1', block: { name: 'music.hertz', slots: { hz: 440 } } };
const HERTZ_220: FoundBlock = { id: 'b2', block: { name: 'music.hertz', slots: { hz: 220 } } };

function slider(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('slider', { name });
}

test('each hertz block in the tool block gives a slider from an octave below to an octave above', async () => {
  await showSlider([HERTZ_440, HERTZ_220]);

  expect(slider('Slider 1').value).toBe('440');
  expect([slider('Slider 1').min, slider('Slider 1').max]).toEqual(['220', '880']);
  expect(slider('Slider 2').getAttribute('aria-valuetext')).toBe('220.00 Hz');
});

test('the up arrow moves a semitone and plays it for a beat at the project tempo', async () => {
  const record = await showSlider([HERTZ_440]);

  fireEvent.keyDown(slider('Slider 1'), { key: 'ArrowUp' });

  expect(Number(slider('Slider 1').value)).toBeCloseTo(466.16, 2);
  expect(record.played).toHaveLength(1);
  expect(record.played[0]?.length).toBe(60 / TEMPO);
  expect(record.unsavedWork).toEqual([true]);
});

test('Shift with the down arrow moves an octave down', async () => {
  await showSlider([HERTZ_440]);

  fireEvent.keyDown(slider('Slider 1'), { key: 'ArrowDown', shiftKey: true });

  expect(Number(slider('Slider 1').value)).toBeCloseTo(220);
});

test('dragging plays a tone as the slider moves', async () => {
  const record = await showSlider([HERTZ_440]);

  fireEvent.change(slider('Slider 1'), { target: { value: '500' } });

  expect(slider('Slider 1').value).toBe('500');
  expect(record.played.map((note) => note.hz)).toEqual([500]);
});

test('Move down then Reset goes back to the starting frequency', async () => {
  await showSlider([HERTZ_440]);

  fireEvent.click(screen.getByRole('button', { name: 'Move down' }));
  expect(Number(slider('Slider 1').value)).toBeCloseTo(415.3, 1);
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

  expect(slider('Slider 1').value).toBe('440');
});

test('"Every tool that writes blocks undoes in one step": Save as action writes a 1/8 note of each frequency', async () => {
  const record = await showSlider([HERTZ_440, HERTZ_220]);
  fireEvent.keyDown(slider('Slider 2'), { key: 'ArrowUp' });

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  const note = (hz: number) => ({
    name: 'music.note',
    slots: { value: '1/8' },
    inside: { do: [{ name: 'music.hertz', slots: { hz } }] },
  });
  expect(record.applied).toHaveLength(1);
  expect(record.written).toEqual([
    [
      {
        name: 'logic.action',
        slots: { name: 'slider' },
        inside: { do: [note(440), note(233.08)] },
      },
    ],
  ]);
});
