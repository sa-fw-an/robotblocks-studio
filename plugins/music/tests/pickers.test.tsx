// @vitest-environment happy-dom
import { act, cleanup, render } from '@testing-library/react';
import type { PickerProps, PlainValue, WheelProps } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { NoteValueWheel } from '../slots/note-value-wheel';
import { PitchWheel } from '../slots/pitch-wheel';
import { makeFakeApi } from './fake-api';

afterEach(cleanup);

type Shown = { wheel: WheelProps | undefined };

// A stand-in for the App's Wheel that keeps the props it was last shown with.
function renderPicker(
  picker: (props: PickerProps) => React.ReactNode,
  value: PlainValue,
  settings: Record<string, PlainValue> = {},
) {
  const shown: Shown = { wheel: undefined };
  const FakeWheel = (props: WheelProps) => {
    shown.wheel = props;
    return null;
  };
  const { api, sound } = makeFakeApi({ settings });
  const Picker = picker;
  render(
    <Picker
      value={value}
      rules={{}}
      quickPicks={[]}
      options={undefined}
      pickerOptions={{}}
      api={api}
      parts={{ Wheel: FakeWheel }}
      preview={() => undefined}
      commit={() => undefined}
      clearPreview={() => undefined}
      cancel={() => undefined}
    />,
  );
  return { shown, sound };
}

function wheelOf(shown: Shown): WheelProps {
  if (shown.wheel === undefined) throw new Error('The picker showed no wheel');
  return shown.wheel;
}

test('the pitch wheel has rings for the name, sharp or flat, and octave, with the pitch picked', () => {
  const { shown } = renderPicker(PitchWheel, { name: 'fa#', octave: 5 });
  const rings = wheelOf(shown).rings;

  expect(rings.map((ring) => ring.wedges.length)).toEqual([7, 5, 8]);
  expect(rings.map((ring) => ring.picked)).toEqual(['fa', '1', '5']);
  expect(wheelOf(shown).startText).toBe('fa♯ 5');
});

test('the pitch wheel shows names as solfège or letters, as the pitch-names setting says', () => {
  const { shown } = renderPicker(
    PitchWheel,
    { name: 'G', octave: 4 },
    { 'pitch-names': 'letters' },
  );

  expect(wheelOf(shown).rings[0]?.wedges.map((wedge) => wedge.word)).toEqual([
    'C',
    'D',
    'E',
    'F',
    'G',
    'A',
    'B',
  ]);
});

test('the pitch wheel can show solfège with East Indian names, keeping the solfège underneath', () => {
  const { shown } = renderPicker(
    PitchWheel,
    { name: 'sol', octave: 4 },
    { 'pitch-names': 'east-indian' },
  );
  const nameRing = wheelOf(shown).rings[0];

  expect(nameRing?.wedges.map((wedge) => wedge.word)).toEqual([
    'sa',
    're',
    'ga',
    'ma',
    'pa',
    'dha',
    'ni',
  ]);
  expect(nameRing?.wedges.map((wedge) => wedge.key)).toEqual([
    'do',
    're',
    'mi',
    'fa',
    'sol',
    'la',
    'ti',
  ]);
});

test('picking a wedge changes one part of the pitch and plays it at once through the sound service', () => {
  const { shown, sound } = renderPicker(PitchWheel, { name: 'sol', octave: 4 });

  let text = '';
  act(() => {
    text = wheelOf(shown).onPick(0, 'la');
  });

  expect(text).toBe('la 4');
  expect(wheelOf(shown).rings[0]?.picked).toBe('la');
  expect(sound.previewNotes).toMatchObject([{ hz: 440, length: 0.5 }]);
  expect(sound.notes).toEqual([]);
});

test('the pitch wheel reads typed pitches and hertz', () => {
  const { shown } = renderPicker(PitchWheel, 440);

  expect(wheelOf(shown).startText).toBe('440 Hz');
  expect(wheelOf(shown).read('ti♭ 3')).toEqual({ name: 'tib', octave: 3 });
  expect(wheelOf(shown).read('nothing')).toBeUndefined();
});

test('the note wheel has 1/1 to 1/64, and plain, dotted or triplet', () => {
  const { shown } = renderPicker(NoteValueWheel, '3/8');
  const rings = wheelOf(shown).rings;

  expect(rings[0]?.wedges.map((wedge) => wedge.word)).toEqual([
    '1/1',
    '1/2',
    '1/4',
    '1/8',
    '1/16',
    '1/32',
    '1/64',
  ]);
  expect(rings.map((ring) => ring.picked)).toEqual(['4', 'dotted']);
});

test('picking a triplet on the note wheel gives the exact note value', () => {
  const { shown } = renderPicker(NoteValueWheel, '1/8');

  let text = '';
  act(() => {
    text = wheelOf(shown).onPick(1, 'triplet');
  });

  expect(text).toBe('1/12');
  expect(wheelOf(shown).read('1/12')).toBe('1/12');
  expect(wheelOf(shown).read('1')).toBe(1);
});
