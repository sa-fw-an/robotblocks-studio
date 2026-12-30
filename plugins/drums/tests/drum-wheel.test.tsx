// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PlainObject, PlainValue, WheelProps } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { DrumWheel } from '../drum-wheel';
import { startDrums } from './start-drums';

afterEach(cleanup);

// The App's Wheel is not ours to import, so this stand-in shows each ring as a group of buttons.
function FakeWheel(props: WheelProps) {
  return (
    <div role="group" aria-label={props.label}>
      {props.rings.map((ring, ringIndex) => (
        <div role="group" aria-label={ring.label} key={ring.label}>
          {ring.wedges.map((wedge) => (
            <button
              key={wedge.key}
              aria-pressed={wedge.key === ring.picked}
              onClick={() => {
                const value = props.read(props.onPick(ringIndex, wedge.key));
                if (value !== undefined) props.picker.preview(value);
              }}
            >
              {wedge.word}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

async function showDrumWheel(pickerOptions: PlainObject, value = 'kick') {
  const { kernel, record } = await startDrums();
  const previews: PlainValue[] = [];
  render(
    <DrumWheel
      value={value}
      rules={{}}
      quickPicks={[]}
      options={undefined}
      pickerOptions={pickerOptions}
      api={kernel.apiFor('drums')}
      parts={{ Wheel: FakeWheel }}
      preview={(picked) => {
        previews.push(picked);
      }}
      commit={() => undefined}
      clearPreview={() => undefined}
      cancel={() => undefined}
    />,
  );
  return { record, previews };
}

function wordsInRing(label: string): (string | null)[] {
  const ring = screen.getByRole('group', { name: label });
  return within(ring)
    .getAllByRole('button')
    .map((button) => button.textContent);
}

test('the drum picker shows the families on the inner ring, then the drums by their English names', async () => {
  await showDrumWheel({ list: 'drums' });

  expect(wordsInRing('Kind of sound')).toEqual(['Drums', 'Bells']);
  expect(wordsInRing('Sound')).toContain('kick drum');
  expect(wordsInRing('Sound')).not.toContain('cow bell');
});

test('picking the bells family shows the bells, and keeps the drum picked so far', async () => {
  const { previews } = await showDrumWheel({ list: 'drums' });

  fireEvent.click(screen.getByRole('button', { name: 'Bells' }));

  expect(wordsInRing('Sound')).toContain('cow bell');
  expect(wordsInRing('Sound')).not.toContain('kick drum');
  expect(previews).toEqual(['kick']);
});

test('each kind of snare, tom and hi hat sits next to the first one in its family', async () => {
  await showDrumWheel({ list: 'drums' });

  expect(wordsInRing('Sound').slice(0, 10)).toEqual([
    'kick drum',
    'heavy kick drum',
    'snare drum',
    'hard snare drum',
    'soft snare drum',
    'snare roll',
    'tom tom',
    'high tom',
    'mid tom',
    'low tom',
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Bells' }));
  expect(wordsInRing('Sound').slice(0, 7)).toEqual([
    'hi hat',
    'closed hi hat',
    'open hi hat',
    'pedal hi hat',
    'ride bell',
    'cow bell',
    'high cow bell',
  ]);
});

test('a slot holding a bell opens the drum picker on the bells family', async () => {
  await showDrumWheel({ list: 'drums' }, 'gong');

  expect(screen.getByRole('button', { name: 'gong', pressed: true })).toBeDefined();
});

test('the effect picker shows sound effects and animals on the inner ring, then the sound effects', async () => {
  await showDrumWheel({ list: 'effects' }, 'clang');

  expect(wordsInRing('Kind of sound')).toEqual(['Sound effects', 'Animals']);
  expect(wordsInRing('Sound')).toEqual([
    'clang',
    'crash',
    'bottle',
    'clap',
    'slap',
    'splash',
    'bubbles',
    'raindrop',
  ]);
});

test('picking the animals family shows the animals, and keeps the effect picked so far', async () => {
  const { previews } = await showDrumWheel({ list: 'effects' }, 'clang');

  fireEvent.click(screen.getByRole('button', { name: 'Animals' }));

  expect(wordsInRing('Sound')).toEqual(['cat', 'cricket', 'dog', 'duck']);
  expect(previews).toEqual(['clang']);
});

test('a slot holding an animal opens the effect picker on the animals family', async () => {
  await showDrumWheel({ list: 'effects' }, 'duck');

  expect(screen.getByRole('button', { name: 'duck', pressed: true })).toBeDefined();
});

test('picking a drum previews it and plays a hit of it through the sound service', async () => {
  const { record, previews } = await showDrumWheel({ list: 'drums' });

  fireEvent.click(screen.getByRole('button', { name: 'snare drum' }));
  await Promise.resolve();

  expect(previews).toEqual(['snare']);
  expect(record.previewHits).toMatchObject([
    { instrument: 'drums.snare', channel: 'drums.picker' },
  ]);
  expect(record.hits).toEqual([]);
});
