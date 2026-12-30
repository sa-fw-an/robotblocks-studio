// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { showSlider, TEMPO } from './show-slider';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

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
});

test('the sliders kept in the project come back, each until its hertz block changes', async () => {
  const kept = { frequencies: [500, 350], setup: [440, 330] };
  const HERTZ_330 = { id: 'b3', block: { name: 'music.hertz', slots: { hz: 330 } } };

  await showSlider([HERTZ_440, HERTZ_330], kept);
  expect(slider('Slider 1').value).toBe('500');
  cleanup();
  await showSlider([HERTZ_220, HERTZ_330], kept);

  expect([slider('Slider 1').value, slider('Slider 2').value]).toEqual(['220', '350']);
});

test('Shift with the down arrow moves an octave down', async () => {
  await showSlider([HERTZ_440]);

  fireEvent.keyDown(slider('Slider 1'), { key: 'ArrowDown', shiftKey: true });

  expect(Number(slider('Slider 1').value)).toBeCloseTo(220);
});

test('a drag holds one tone that bends with the slider, and ends when it is let go', async () => {
  const record = await showSlider([HERTZ_440]);

  fireEvent.pointerDown(slider('Slider 1'));
  fireEvent.change(slider('Slider 1'), { target: { value: '500' } });
  fireEvent.change(slider('Slider 1'), { target: { value: '520' } });
  fireEvent.pointerUp(slider('Slider 1'));

  expect(record.held).toEqual(['start 440', 'bend 500', 'bend 520', 'end']);
  expect(record.played).toEqual([]);
  expect(record.kept.at(-1)).toMatchObject({ frequencies: [520], setup: [440] });
});

test('a move with nothing held, like Page Up or a screen reader, plays a tone', async () => {
  const record = await showSlider([HERTZ_440]);

  fireEvent.change(slider('Slider 1'), { target: { value: '500' } });

  expect(record.played.map((note) => note.hz)).toEqual([500]);
});

test('with a step size of a quarter tone the arrow keys move half a semitone', async () => {
  await showSlider([HERTZ_440]);

  fireEvent.click(screen.getByRole('button', { name: 'Quarter tone' }));
  fireEvent.keyDown(slider('Slider 1'), { key: 'ArrowUp' });

  expect(Number(slider('Slider 1').value)).toBeCloseTo(452.89, 2);
});

test('Move down then Reset goes back to the starting frequency', async () => {
  await showSlider([HERTZ_440]);

  fireEvent.click(screen.getByRole('button', { name: 'Move down' }));
  expect(Number(slider('Slider 1').value)).toBeCloseTo(415.3, 1);
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

  expect(slider('Slider 1').value).toBe('440');
});

test('Save as action writes a 1/8 note of each frequency', async () => {
  const record = await showSlider([HERTZ_440, HERTZ_220]);
  fireEvent.keyDown(slider('Slider 2'), { key: 'ArrowUp' });

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  const note = (hz: number) => ({
    name: 'music.note',
    slots: { value: '1/8' },
    inside: { do: [{ name: 'music.hertz', slots: { hz } }] },
  });
  expect(record.applied).toHaveLength(1);
  expect(record.shown).toEqual(['new1']);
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

// A 1/8 note is half a beat.
const EIGHTH_MILLISECONDS = 30_000 / TEMPO;

test('Play is the first and only main action, and plays each slider in turn as a 1/8 note', async () => {
  vi.useFakeTimers();
  const record = await showSlider([HERTZ_440, HERTZ_220]);

  const main = screen.getByRole('button', { name: 'Play' });
  fireEvent.click(main);
  act(() => {
    vi.advanceTimersByTime(2 * EIGHTH_MILLISECONDS);
  });

  expect([...document.querySelectorAll('.rbs-tool-main')]).toEqual([main]);
  expect(record.played.map((note) => note.hz)).toEqual([440, 220]);
  expect(record.played[0]?.length).toBe(EIGHTH_MILLISECONDS / 1000);
});

test('while Play plays, it turns into Stop and the status line says which slider sounds', async () => {
  vi.useFakeTimers();
  await showSlider([HERTZ_440, HERTZ_220]);

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(EIGHTH_MILLISECONDS + 1);
  });

  expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('Playing slider 2');
});

test('the status line says how to move the sliders while nothing plays', async () => {
  await showSlider([HERTZ_440]);

  expect(screen.getByRole('status').textContent).toMatch(/arrow keys/);
});

test('after Save as action the status line says what it made and that undo takes it back', async () => {
  await showSlider([HERTZ_440]);

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the pitch slider action. Undo takes it back.',
  );
});
