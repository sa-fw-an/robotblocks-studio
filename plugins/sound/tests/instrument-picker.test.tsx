// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PickerProps, WheelProps } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { InstrumentPicker } from '../instrument-picker';
import { BUILT_IN_INSTRUMENTS } from '../instruments';
import { makeFakeApi, makeFakeOutput } from './fakes';
import { makeSoundService } from '../sound-service';

afterEach(cleanup);

// The texts the Wheel's typed-value box would show after each pick.
const typedTexts: string[] = [];

// A plain stand-in for the App's Wheel: one group of buttons per ring.
function FakeWheel({ rings, onPick }: WheelProps) {
  return (
    <div>
      {rings.map((ring, ringIndex) => (
        <div key={ring.label} role="group" aria-label={ring.label}>
          {ring.wedges.map((wedge) => (
            <button
              key={wedge.key}
              onClick={() => {
                typedTexts.push(onPick(ringIndex, wedge.key));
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

function makeSoundApi() {
  const fake = makeFakeOutput();
  const { api } = makeFakeApi(fake.clock);
  const sound = makeSoundService(api.time, api.engine, fake.output);
  for (const { name, source } of BUILT_IN_INSTRUMENTS) {
    sound.registerInstrument(`sound.${name}`, source);
  }
  sound.registerInstrument('drums.kick', { kind: 'unpitched-sample', url: 'kick.mp3' });
  void sound.load(sound.listInstruments());
  api.services.provide('sound', sound);
  return { api, events: fake.events };
}

function showPicker(value: string) {
  const { api, events } = makeSoundApi();
  const props: PickerProps = {
    value,
    rules: {},
    quickPicks: [],
    options: undefined,
    pickerOptions: {},
    api,
    parts: { Wheel: FakeWheel },
    preview: vi.fn(),
    clearPreview: vi.fn(),
    commit: vi.fn(),
    cancel: vi.fn(),
  };
  render(<InstrumentPicker {...props} />);
  return { events };
}

function wedgeWords(ringLabel: string): string[] {
  const ring = screen.getByRole('group', { name: ringLabel });
  return within(ring)
    .getAllByRole('button')
    .map((button) => button.textContent);
}

test("the picker opens on the picked instrument's family", () => {
  showPicker('sound.piano');
  expect(wedgeWords('picker.instruments')).toEqual([
    'instruments.piano',
    'instruments.harmonium',
    'instruments.celeste',
  ]);
});

test('picking a family shows its instruments', () => {
  showPicker('sound.piano');
  fireEvent.click(screen.getByRole('button', { name: 'families.wind' }));
  expect(wedgeWords('picker.instruments')).toContain('instruments.flute');
});

test('picking an instrument plays a note on it, through the sound service', async () => {
  const { events } = showPicker('sound.piano');
  fireEvent.click(screen.getByRole('button', { name: 'families.wind' }));
  fireEvent.click(screen.getByRole('button', { name: 'instruments.flute' }));
  await vi.waitFor(() => {
    expect(events).toMatchObject([{ kind: 'start', sound: { kind: 'sample' } }]);
  });
  expect(typedTexts.at(-1)).toBe('flute');
});

test('only families with tuned instruments are shown, so drums, which have their own wheel, are left out', () => {
  showPicker('sound.piano');
  expect(wedgeWords('picker.families')).not.toContain('families.more');
});
