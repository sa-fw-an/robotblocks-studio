// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import type { PlainValue, WheelProps } from '@rbs/plugin-api';
import { colorToCss } from '../color-model';
import { ColorPicker } from '../color-picker';
import { NAMED_COLORS } from '../named-colors';
import { startStageWorld } from './stage-world';

afterEach(cleanup);

// Stands in for the App's Wheel: a button per wedge and the typed-value box, previewing what reads well.
function FakeWheel({ picker, rings, startText, onPick, read }: WheelProps) {
  const [text, setText] = useState(startText);
  const change = (newText: string) => {
    setText(newText);
    const value = read(newText);
    if (value === undefined) picker.clearPreview();
    else picker.preview(value);
  };
  return (
    <div>
      {rings.map((ring, ringIndex) =>
        ring.wedges.map((wedge) => (
          <button
            key={`${ring.label}-${wedge.key}`}
            aria-label={`${ring.label} ${wedge.word}`}
            aria-pressed={wedge.key === ring.picked}
            onClick={() => {
              change(onPick(ringIndex, wedge.key));
            }}
          />
        )),
      )}
      <input
        value={text}
        onChange={(event) => {
          change(event.target.value);
        }}
      />
    </div>
  );
}

async function showPicker(value: PlainValue) {
  const { api } = await startStageWorld();
  const previews: PlainValue[] = [];
  const commits: PlainValue[] = [];
  render(
    <ColorPicker
      value={value}
      rules={{}}
      quickPicks={[]}
      options={undefined}
      pickerOptions={{}}
      api={api}
      parts={{ Wheel: FakeWheel }}
      preview={(previewed) => {
        previews.push(previewed);
      }}
      commit={(committed) => {
        commits.push(committed);
      }}
      clearPreview={() => undefined}
      cancel={() => undefined}
    />,
  );
  return { previews, commits };
}

function swatchColor(): string {
  return screen.getByRole('img').style.background;
}

test('the box starts with the slot’s colour as text', async () => {
  await showPicker({ hue: 70, shade: 25, grey: 100 });

  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('70, 25, 100');
});

test('the rings show the hue, shade and grey of the slot’s colour as picked', async () => {
  await showPicker(70);

  const pressed = screen
    .getAllByRole('button', { pressed: true })
    .map((button) => button.getAttribute('aria-label'));
  expect(pressed).toEqual([
    'stage.picker.hue stage.picker.colors.blue',
    'stage.picker.shade 50',
    'stage.picker.grey 100',
  ]);
});

test('picking a shade previews the colour with only its shade changed', async () => {
  const { previews } = await showPicker(70);

  fireEvent.click(screen.getByLabelText('stage.picker.shade 25'));

  expect(previews).toEqual([{ hue: 70, shade: 25, grey: 100 }]);
});

test('picks add up: a hue, then a grey, keeps both', async () => {
  const { previews } = await showPicker(70);

  fireEvent.click(screen.getByLabelText('stage.picker.hue stage.picker.colors.red'));
  fireEvent.click(screen.getByLabelText('stage.picker.grey 0'));

  expect(previews.at(-1)).toEqual({ hue: 0, shade: 50, grey: 0 });
});

test('the swatch shows each previewed colour, picked or typed', async () => {
  await showPicker(70);
  const before = swatchColor();

  fireEvent.change(screen.getByRole('textbox'), { target: { value: '0, 0, 0' } });

  expect(swatchColor()).not.toBe(before);
  expect(swatchColor()).toBe(colorToCss({ hue: 0, shade: 0, grey: 0 }));
});

test('typed text that is not a colour is not previewed', async () => {
  const { previews } = await showPicker(70);

  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'blue-ish' } });

  expect(previews).toEqual([]);
});

test('the swatch goes back to the slot’s colour while the typed text is not one', async () => {
  await showPicker(70);
  const before = swatchColor();

  fireEvent.change(screen.getByRole('textbox'), { target: { value: '0' } });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '0, 5' } });

  expect(swatchColor()).toBe(before);
});

test('the named colours each have a button, named by its colour', async () => {
  await showPicker(70);

  const names = within(screen.getByRole('group', { name: 'stage.picker.namedColors' }))
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label'));
  expect(names).toEqual(
    Object.keys(NAMED_COLORS).map((name) => `stage.settings.background.${name}`),
  );
});

test('picking a named colour sets the slot to it in one commit', async () => {
  const { previews, commits } = await showPicker(70);

  fireEvent.click(screen.getByLabelText('stage.settings.background.red'));

  expect(commits).toEqual([NAMED_COLORS.red]);
  expect(previews).toEqual([]);
});

test('each named colour button shows its own colour', async () => {
  await showPicker(70);

  const black = screen.getByLabelText('stage.settings.background.black');

  expect(black.style.background).toBe(colorToCss(NAMED_COLORS.black));
});
