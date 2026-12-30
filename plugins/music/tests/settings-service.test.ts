import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeSettingsService } from '../settings-service';
import { makeFakeApi } from './fake-api';

test('the starting music is the project settings', () => {
  const settings = {
    tempo: 120,
    meter: '6/8',
    key: 'D',
    mode: 'minor',
    instrument: 'sound.flute',
    a4: 432,
  };
  const { api } = makeFakeApi({ settings });

  expect(makeSettingsService(api).startingMusic()).toEqual({
    tempo: 120,
    meter: { beatsPerBar: 6, beatValue: makeFraction(1, 8) },
    key: { tonic: 'D', mode: 'minor' },
    instrument: 'sound.flute',
    a4: 432,
  });
});

test('a project that set nothing starts at 90 in 4/4, C major, A4 at 440 Hz', () => {
  const { api } = makeFakeApi();

  expect(makeSettingsService(api).startingMusic()).toEqual({
    tempo: 90,
    meter: { beatsPerBar: 4, beatValue: makeFraction(1, 4) },
    key: { tonic: 'C', mode: 'major' },
    instrument: 'sound.electronic-synth',
    a4: 440,
  });
});
