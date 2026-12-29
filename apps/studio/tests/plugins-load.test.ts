import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { startTestBase } from './test-base';

// Every plugin in the catalog, so a new one is tested as soon as it exists.
const PLUGIN_NAMES = catalog.map((entry) => entry.info.name);

test.each(PLUGIN_NAMES)(
  '%s starts with only its needs, and leaves nothing behind once stopped',
  async (name) => {
    const { kernel, errors } = await startTestBase([name]);

    expect(kernel.turnedOff).toEqual([]);
    expect(kernel.plugins.map(({ info }) => info.name)).toContain(name);

    kernel.stopPlugins();

    for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
    expect(errors).toEqual([]);
  },
);

// Projects and saved windows point at tools by these names, so one here may never change or go. A new tool adds its own.
const RELEASED_TOOLS = [
  'ai.ask',
  'arpeggio.arpeggio',
  'chord-builder.builder',
  'code.code',
  'groove.groove',
  'hum.tune',
  'import-song.import',
  'lego-scanner.scanner',
  'lessons.lessons',
  'live-score.score',
  'meter-tool.meter',
  'mixer.mixer',
  'mode-wheel.wheel',
  'music-keyboard.keys',
  'oscilloscope.scope',
  'phrase-maker.grid',
  'pitch-drum-matrix.matrix',
  'pitch-slider.slider',
  'pitch-staircase.staircase',
  'planet.planet',
  'play-along.play-along',
  'rhythm-maker.ruler',
  'rooms.room',
  'sampler.sampler',
  'save-points.list',
  'sing-along.words',
  'song-timeline.timeline',
  'statistics.statistics',
  'status.table',
  'temperament.tuning',
  'tempo-tool.tempo',
  'timbre.timbre',
];

test('every tool is listed, and keeps its released name', async () => {
  const { kernel } = await startTestBase(PLUGIN_NAMES);

  expect([...kernel.registry.tools.keys()].toSorted()).toEqual(RELEASED_TOOLS);
});
