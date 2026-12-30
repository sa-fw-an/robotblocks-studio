// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { NewBlock, ProjectSlotValue } from '@rbs/plugin-api';
import type { FoundBlock } from '../../tools/services';
import { changingKey, G_MAJOR_KEY, movableDoSemitones, PITCHES } from './pitches-stand-in';
import { showStaircase, TEMPO } from './show-staircase';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const SOL_3: FoundBlock = {
  id: 'b1',
  block: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 3 } } },
};
const DO_4: FoundBlock = {
  id: 'b2',
  block: { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } },
};
const BEAT_MILLISECONDS = 60_000 / TEMPO;

function stairTexts(): string[] {
  const list = screen.getByRole('list', { name: 'Stairs' });
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
}

function clickStair(pitch: string): void {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`, ${pitch}, ratio`) }));
}

test('each pitch block in the tool block gives a stair, highest first', async () => {
  await showStaircase([SOL_3, DO_4]);

  expect(stairTexts()).toEqual([
    'Play261.63 Hz, do 4, ratio 1/1',
    'Play196.00 Hz, sol 3, ratio 1/1',
  ]);
});

test('clicking a stair adds a stair 3/2 above, and plays it for a beat', async () => {
  const record = await showStaircase([SOL_3]);

  clickStair('sol 3');

  expect(stairTexts()).toEqual([
    'Play294.00 Hz, re 4, ratio 3/2',
    'Play196.00 Hz, sol 3, ratio 1/1',
  ]);
  expect(record.played.map((note) => Math.round(note.hz))).toEqual([294]);
  expect(record.played[0]?.length).toBe(BEAT_MILLISECONDS / 1000);
});

test('leaving a ratio box with a number it can’t use puts the number in use back', async () => {
  await showStaircase();
  const box = screen.getByRole('spinbutton', { name: 'Ratio, top number' });

  fireEvent.change(box, { target: { value: '0' } });
  fireEvent.blur(box);

  expect(box).toHaveProperty('value', '3');
});

test('typing 2 over 1 in the ratio boxes makes the next stair an octave up', async () => {
  await showStaircase([SOL_3]);

  fireEvent.change(screen.getByRole('spinbutton', { name: 'Ratio, top number' }), {
    target: { value: '2' },
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Ratio, bottom number' }), {
    target: { value: '1' },
  });
  clickStair('sol 3');

  expect(stairTexts()[0]).toBe('Play392.00 Hz, sol 4, ratio 2/1');
});

test('a stair above 16744.04 Hz is refused with a message', async () => {
  await showStaircase([{ id: 'b3', block: { name: 'music.hertz', slots: { hz: 12000 } } }]);

  fireEvent.click(screen.getByRole('button', { name: /^12000\.00 Hz/ }));

  expect(stairTexts()).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toMatch(/outside/);
});

// Clear is in the ⋯ menu.
function chooseMore(item: string): void {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
}

test('Undo takes back the last stair added, and Clear the rest; the block’s stair stays', async () => {
  await showStaircase([SOL_3]);
  clickStair('sol 3');
  clickStair('re 4');

  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(stairTexts()).toHaveLength(2);
  chooseMore('Clear');

  expect(stairTexts()).toEqual(['Play196.00 Hz, sol 3, ratio 1/1']);
});

test('Undo sits in the action bar after Save as action, and is off until a stair is added', async () => {
  await showStaircase([SOL_3]);

  const bar = [...document.querySelectorAll('.rbs-tool-actions > button')];

  expect(bar.map((button) => button.textContent)).toEqual([
    'Play up and down',
    'Play chord',
    'Save as action',
    'Undo',
  ]);
  expect(screen.getByRole('button', { name: 'Undo' })).toHaveProperty('disabled', true);
});

test('Play up and down plays each stair for a beat, lowest to highest and back', async () => {
  vi.useFakeTimers();
  const record = await showStaircase([SOL_3, DO_4]);

  fireEvent.click(screen.getByRole('button', { name: 'Play up and down' }));
  act(() => {
    vi.advanceTimersByTime(3 * BEAT_MILLISECONDS);
  });

  expect(record.played.map((note) => Math.round(note.hz))).toEqual([196, 262, 196]);
  expect(screen.getByRole('button', { name: 'Play up and down' })).toBeTruthy();
});

test('Play up and down is the first and only main action', async () => {
  await showStaircase([SOL_3, DO_4]);

  const bar = screen.getByRole('button', { name: 'Play up and down' }).parentElement;

  expect(bar?.querySelector('button')?.textContent).toBe('Play up and down');
  expect(document.querySelectorAll('.rbs-tool-main')).toHaveLength(1);
});

test('the status line says how many stairs there are and what a click adds', async () => {
  await showStaircase([SOL_3]);

  clickStair('sol 3');

  expect(screen.getByRole('status').textContent).toBe(
    'Stairs: 2. Click a stair to add one at 3/2 times its frequency.',
  );
});

test('after Save as action the status line says what it made and that undo takes it back', async () => {
  await showStaircase([SOL_3]);

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the pitch staircase action. Undo in the top bar takes it back.',
  );
});

test('Play chord plays every stair at once', async () => {
  const record = await showStaircase([SOL_3, DO_4]);

  fireEvent.click(screen.getByRole('button', { name: 'Play chord' }));

  expect(record.played.map((note) => Math.round(note.hz))).toEqual([262, 196]);
});

test('Save as action writes a stair action of pitch and hertz blocks, highest first, each made stair as its first stair hertz times its ratio', async () => {
  const record = await showStaircase([SOL_3]);
  clickStair('sol 3');

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(record.applied).toHaveLength(1);
  expect(record.shown).toEqual(['new1']);
  expect(record.written).toEqual([
    [
      {
        name: 'logic.action',
        slots: { name: 'stair' },
        inside: {
          do: [
            {
              name: 'music.hertz',
              plugged: { hz: { name: 'logic.times', slots: { left: 196, right: '3/2' } } },
            },
            { name: 'music.pitch', slots: { pitch: { name: 'G', octave: 3 } } },
          ],
        },
      },
    ],
  ]);
});

// The pitch of the first block in the saved action.
function firstSavedPitch(written: NewBlock[][]): ProjectSlotValue | undefined {
  return written[0]?.[0]?.inside?.do?.[0]?.slots?.pitch;
}

test('in F major a stair on a black key is saved as B flat, not A sharp', async () => {
  const record = await showStaircase([
    { id: 'b4', block: { name: 'music.hertz', slots: { hz: 466.1638 } } },
  ]);

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(firstSavedPitch(record.written)).toEqual({ name: 'Bb', octave: 4 });
});

test('in F major a stair on a black key is named ti flat, as it is saved, on screen and to a screen reader', async () => {
  await showStaircase([{ id: 'b4', block: { name: 'music.hertz', slots: { hz: 466.16 } } }]);

  expect(stairTexts()).toEqual(['Play466.16 Hz, ti♭ 4, ratio 1/1']);
  expect(screen.getByRole('button', { name: 'Play ti♭ 4' })).not.toBeNull();
});

test('in G major a stair on the black key above F is still named fa sharp', async () => {
  await showStaircase(
    [{ id: 'b5', block: { name: 'music.hertz', slots: { hz: 369.99 } } }],
    G_MAJOR_KEY,
  );

  expect(stairTexts()).toEqual(['Play369.99 Hz, fa♯ 4, ratio 1/1']);
});

test('with movable do on, a saved stair plays the hertz the stair played', async () => {
  const record = await showStaircase([SOL_3]);

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  const semitones = movableDoSemitones(firstSavedPitch(record.written)) ?? 0;
  expect(PITCHES.hertzOfSemitones(semitones)).toBeCloseTo(196, 1);
});

test('changing the key to F major while the staircase is open names the stair la♯ 4 again as ti♭ 4', async () => {
  const TI_FLAT_4: FoundBlock = {
    id: 'b3',
    block: { name: 'music.pitch', slots: { pitch: { name: 'tib', octave: 4 } } },
  };
  const { key, changeToFMajor } = changingKey();
  await showStaircase([TI_FLAT_4], key);
  expect(stairTexts()).toEqual(['Play466.16 Hz, la♯ 4, ratio 1/1']);

  act(changeToFMajor);

  expect(stairTexts()).toEqual(['Play466.16 Hz, ti♭ 4, ratio 1/1']);
});

test('added stairs are kept: closing the staircase and opening it again from its block brings them back', async () => {
  const record = await showStaircase([SOL_3]);
  clickStair('sol 3');
  cleanup();

  await showStaircase([SOL_3], undefined, record.kept.at(-1));

  expect(stairTexts()).toEqual([
    'Play294.00 Hz, re 4, ratio 3/2',
    'Play196.00 Hz, sol 3, ratio 1/1',
  ]);
});

test('when a pitch block changes, only the stairs that grew from it go', async () => {
  const record = await showStaircase([SOL_3, DO_4]);
  clickStair('do 4');
  clickStair('sol 3');
  cleanup();
  const FA_3 = { id: 'b1', block: { name: 'music.hertz', slots: { hz: 174 } } };

  await showStaircase([FA_3, DO_4], undefined, record.kept.at(-1));

  expect(stairTexts()).toEqual([
    'Play392.44 Hz, sol 4, ratio 3/2',
    'Play261.63 Hz, do 4, ratio 1/1',
    expect.stringMatching(/^Play174.00 Hz/),
  ]);
});

test('kept stairs are not used once the stair they grew from is gone from the block', async () => {
  const record = await showStaircase([SOL_3]);
  clickStair('sol 3');
  cleanup();

  await showStaircase([DO_4], undefined, record.kept.at(-1));

  expect(stairTexts()).toEqual(['Play261.63 Hz, do 4, ratio 1/1']);
});
