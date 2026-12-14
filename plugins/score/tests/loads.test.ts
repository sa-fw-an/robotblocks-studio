import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { HeadlessRender, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import type { ScoreService } from '../services';

const EMPTY_PROJECT: Project = {
  format: 1,
  id: 'p',
  title: 'Quiet',
  created: '',
  modified: '',
  app: '',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

// A plugin's tests may not import another plugin, so `music` is an empty stand-in.
const musicStandIn = {
  info: {
    name: 'music',
    version: 1,
    api: PLUGIN_API_VERSION,
    title: '',
    description: '',
    needs: [],
  },
  load: () => Promise.resolve({}),
};

function startWithOnlyItsNeeds() {
  return startPlugins({
    catalog: [musicStandIn, { info, load: () => Promise.resolve(contents) }],
    chosen: ['music', info.name],
    // The score words the pitches it rounds; here a text key stands for its words.
    base: { ...makeBaseStandIns(), findText: (key: string) => key },
    reportError: (error) => {
      throw error;
    },
  });
}

const EMPTY_RENDER: HeadlessRender = {
  bookings: [],
  messages: [],
  endReason: 'finished',
  endTime: 0,
};

test('the plugin loads and starts with only its needs, and its score service reads a render', async () => {
  const kernel = await startWithOnlyItsNeeds();
  const score = kernel.apiFor(info.name).services.get<ScoreService>('score');

  expect(kernel.turnedOff).toEqual([]);
  expect(score.read(EMPTY_PROJECT, EMPTY_RENDER)).toEqual({
    title: 'Quiet',
    tempo: 90,
    parts: [],
    rounded: [],
  });
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});

test('the score service places a drum on the drum staff, as the exporters write it', async () => {
  const kernel = await startWithOnlyItsNeeds();
  const score = kernel.apiFor(info.name).services.get<ScoreService>('score');

  expect(score.placeDrum('drums.snare')).toMatchObject({ step: 'C', octave: 5, staff: 'kit' });
  expect(score.placeDrum('drums.gong')).toMatchObject({ step: 'B', octave: 4, staff: 'line' });
});

test('without the drums plugin, a drum is named by its full instrument name', async () => {
  const kernel = await startWithOnlyItsNeeds();
  const score = kernel.apiFor(info.name).services.get<ScoreService>('score');

  expect(score.placeDrum('drums.snare').name).toBe('drums.snare');
});
