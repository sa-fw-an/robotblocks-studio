import { makeBaseStandIns } from '@rbs/kernel';
import { makeFraction } from '@rbs/plugin-api';
import type { HeadlessRender } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import type { MusicSettingsService } from '../../music/services';
import type { SoundNamesService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';
import type { ScoreService } from '../services';
import { drumNames } from './drum-names';

// A plugin's tests may not import another plugin, so `music` is a stand-in giving only the starting music.
const MUSIC_SETTINGS: MusicSettingsService = {
  startingMusic: () => ({
    tempo: 90,
    meter: { beatsPerBar: 4, beatValue: makeFraction(1, 4) },
    key: { tonic: 'C', mode: 'major' },
    a4: 440,
    instrument: 'sound.electronic-synth',
  }),
};

// A made-up instrument that writes the program another one reads.
const SOUND_NAMES: SoundNamesService = {
  nameOf: (instrument) => instrument,
  listPrograms: () => [
    { instrument: 'sound.saw', midi: { writes: 81, reads: [84] } },
    { instrument: 'sound.synth', midi: { writes: 81, reads: [81] } },
  ],
};

function startWithNeedsAnd(...more: string[]) {
  return startWithBase(
    [
      makeServicePlugin('sound', { 'sound.names': SOUND_NAMES }),
      makeServicePlugin('drums', { 'drums.names': drumNames }),
      makeServicePlugin('music', { 'music.settings': MUSIC_SETTINGS }),
      makePlugin('logic'),
      { info, load: () => Promise.resolve(contents) },
    ],
    ['sound', 'music', 'logic', info.name, ...more],
    // The score words the pitches it rounds; here a text key stands for its words.
    { ...makeBaseStandIns(), findText: (key: string) => key, notify: () => undefined },
  );
}

const EMPTY_RENDER: HeadlessRender = {
  bookings: [],
  messages: [],
  endReason: 'finished',
  endTime: 0,
};

test('the plugin loads and starts with only its needs, and its score service reads a render', async () => {
  const kernel = await startWithNeedsAnd();
  const score = kernel.apiFor(info.name).services.get<ScoreService>('score');

  // A render with no notes is nothing to save, so no score.
  const render = () => Promise.resolve(EMPTY_RENDER);
  expect(await score.read(EMPTY_PROJECT, { render })).toBeUndefined();
});

async function findScore(...more: string[]): Promise<ScoreService> {
  const kernel = await startWithNeedsAnd(...more);
  return kernel.apiFor(info.name).services.get<ScoreService>('score');
}

test('a drum the drums plugin adds is placed, written and read back as that plugin says', async () => {
  const score = await findScore('drums');

  expect(score.placeDrum('drums.frog')).toEqual({
    instrument: 'drums.frog',
    name: 'frog',
    lilypondName: 'cabasa',
    step: 'D',
    octave: 6,
    head: 'x',
    staff: 'kit',
    midiKey: 38,
  });
  expect([90, 38].map((key) => score.drumOf(key))).toEqual(['drums.frog', 'drums.snare']);
  expect(score.drumOfKeyAt(38, 'drums.frog')).toBe('drums.frog');
});

test('an instrument the sound plugin adds writes its program, and only the one that reads it comes back', async () => {
  const score = await findScore();

  expect(score.programOf('sound.saw')).toBe(81);
  expect([81, 84].map((program) => score.instrumentOf(program))).toEqual([
    'sound.synth',
    'sound.saw',
  ]);
});

test('without the drums plugin, a drum goes on the percussion line by its full name, as the bass drum', async () => {
  const score = await findScore();

  const drum = { name: 'drums.snare', staff: 'line', midiKey: 36 };
  expect(score.placeDrum('drums.snare')).toMatchObject(drum);
});
