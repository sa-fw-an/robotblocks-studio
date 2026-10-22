// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PlainObject, PlainValue, WheelProps } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { DrumWheel } from '../drum-wheel';
import { startDrums } from './start-drums';

afterEach(cleanup);

// The App's Wheel is not ours to import, so this stand-in shows each wedge as a button.
function FakeWheel(props: WheelProps) {
  return (
    <div role="group" aria-label={props.label}>
      {props.rings[0]?.wedges.map((wedge) => (
        <button
          key={wedge.key}
          onClick={() => {
            const value = props.read(props.onPick(0, wedge.key));
            if (value !== undefined) props.picker.preview(value);
          }}
        >
          {wedge.word}
        </button>
      ))}
    </div>
  );
}

async function showDrumWheel(pickerOptions: PlainObject) {
  const { kernel, record } = await startDrums();
  const previews: PlainValue[] = [];
  render(
    <DrumWheel
      value="kick"
      rules={{}}
      quickPicks={[]}
      options={undefined}
      pickerOptions={pickerOptions}
      api={kernel.apiFor('drums')}
      parts={{ Wheel: FakeWheel }}
      preview={(value) => {
        previews.push(value);
      }}
      commit={() => undefined}
      cancel={() => undefined}
    />,
  );
  return { record, previews };
}

test('the drum picker shows each drum by its English name', async () => {
  await showDrumWheel({ list: 'drums' });

  expect(screen.getByRole('button', { name: 'kick drum' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'bubbles' })).toBeNull();
});

test('the effect picker shows only the sound effects', async () => {
  await showDrumWheel({ list: 'effects' });

  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'clang',
    'bubbles',
    'raindrop',
  ]);
});

test('picking a drum previews it and plays a hit of it through the sound service', async () => {
  const { record, previews } = await showDrumWheel({ list: 'drums' });

  fireEvent.click(screen.getByRole('button', { name: 'snare drum' }));
  await Promise.resolve();

  expect(previews).toEqual(['snare']);
  expect(record.loads).toEqual([['drums.snare']]);
  expect(record.hits).toMatchObject([{ instrument: 'drums.snare', channel: 'drums.picker' }]);
});

test('a drum preview is booked at the run time of now, like the pitch and instrument previews', async () => {
  const { record } = await showDrumWheel({ list: 'drums' });

  fireEvent.click(screen.getByRole('button', { name: 'snare drum' }));
  await Promise.resolve();

  expect(record.hits).toMatchObject([{ at: 6 }]);
});
