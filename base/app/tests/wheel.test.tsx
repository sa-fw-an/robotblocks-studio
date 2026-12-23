// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import type { PickerProps } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { renderPicker } from './picker-setup';
import { fakePhoneScreen } from './window-fakes';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const NAMES = ['do', 're', 'mi'];
const OCTAVES = ['3', '4', '5'];

type Picked = { name: string; octave: string };

function wedgesOf(words: readonly string[]) {
  return words.map((word) => ({ key: word, word }));
}

// A picker with two rings: a ring of names and a ring of octaves.
function NameAndOctave(props: PickerProps) {
  const { Wheel } = props.parts;
  const [picked, setPicked] = useState<Picked>({ name: 'do', octave: '4' });
  return (
    <Wheel
      picker={props}
      label="name and octave"
      rings={[
        { label: 'name', wedges: wedgesOf(NAMES), picked: picked.name },
        { label: 'octave', wedges: wedgesOf(OCTAVES), picked: picked.octave },
      ]}
      startText="do 4"
      onPick={(ring, key) => {
        const next = ring === 0 ? { ...picked, name: key } : { ...picked, octave: key };
        setPicked(next);
        return `${next.name} ${next.octave}`;
      }}
      read={(text) => (text.trim() === '' ? undefined : text)}
    />
  );
}

test('each ring of the wheel is read out by its own label', () => {
  renderPicker(NameAndOctave);
  const rings = screen.getAllByRole('radiogroup');
  expect(rings.map((ring) => ring.getAttribute('aria-label'))).toEqual(['name', 'octave']);
});

test('each ring is one stop in the Tab order, on its picked wedge', () => {
  renderPicker(NameAndOctave);
  const tabStops = screen.getAllByRole('radio').filter((wedge) => wedge.tabIndex === 0);
  expect(tabStops.map((wedge) => wedge.getAttribute('aria-label'))).toEqual(['do', '4']);
});

test('picking a wedge shows the text the picker gives back and previews it', () => {
  const calls = renderPicker(NameAndOctave);
  fireEvent.click(screen.getByRole('radio', { name: 'mi' }));
  expect(screen.getByRole('textbox')).toHaveProperty('value', 'mi 4');
  expect(calls.previews).toEqual(['mi 4']);
});

test('OK commits the text in the middle of the wheel', () => {
  const calls = renderPicker(NameAndOctave);
  fireEvent.click(screen.getByRole('radio', { name: '5' }));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(calls.commits).toEqual(['do 5']);
});

test('the wheel is drawn in a view box, so it shrinks to fit a narrow screen', () => {
  renderPicker(NameAndOctave);
  const wheel = screen.getByRole('group', { name: 'name and octave' });
  expect(wheel.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 392 392');
  expect(wheel.querySelector('svg')?.getAttribute('width')).toBe('100%');
});

test('the picked wedge and its word take the picked look from the theme', () => {
  renderPicker(NameAndOctave);
  const picked = screen.getByRole('radio', { name: 'do' });
  expect(picked.getAttribute('class')).toBe('rbs-wheel-wedge');
  expect(picked.getAttribute('fill')).toBeNull();
  expect(picked.nextElementSibling?.getAttribute('class')).toBe('rbs-wheel-word is-picked');
});

test('on a phone the wheel shows its rings as lists of buttons, with no drawn wheel', () => {
  fakePhoneScreen();
  renderPicker(NameAndOctave);
  const wheel = screen.getByRole('group', { name: 'name and octave' });
  const rings = screen.getAllByRole('radiogroup');
  expect(wheel.querySelector('svg')).toBeNull();
  expect(rings.map((ring) => ring.textContent)).toEqual(['namedoremi', 'octave345']);
  expect(screen.getByRole('radio', { name: 'do' }).tagName).toBe('BUTTON');
});

test('on a phone picking from the lists previews the same text, and OK commits it', () => {
  fakePhoneScreen();
  const calls = renderPicker(NameAndOctave);
  fireEvent.click(screen.getByRole('radio', { name: 'mi' }));
  fireEvent.click(screen.getByRole('radio', { name: '5' }));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(calls.previews).toEqual(['mi 4', 'mi 5']);
  expect(calls.commits).toEqual(['mi 5']);
});

test('on a phone each list is one Tab stop, on its picked choice, and arrows move along it', () => {
  fakePhoneScreen();
  renderPicker(NameAndOctave);
  const tabStops = screen.getAllByRole('radio').filter((choice) => choice.tabIndex === 0);
  expect(tabStops.map((choice) => choice.textContent)).toEqual(['do', '4']);
  fireEvent.keyDown(screen.getByRole('radio', { name: 'do' }), { key: 'ArrowRight' });
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: 're' }));
});

test('on a phone in a right-to-left language Left goes to the next choice, which is on the left', () => {
  fakePhoneScreen();
  document.body.dir = 'rtl';
  renderPicker(NameAndOctave);

  fireEvent.keyDown(screen.getByRole('radio', { name: 'do' }), { key: 'ArrowLeft' });
  document.body.removeAttribute('dir');

  expect(document.activeElement).toBe(screen.getByRole('radio', { name: 're' }));
});
