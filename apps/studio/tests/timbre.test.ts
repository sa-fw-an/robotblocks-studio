import { createTestClock, runHeadless } from '@rbs/engine';
import { expect, test, vi } from 'vitest';
import type { InstrumentSource, NoteBooking, SoundService } from '../../../plugins/sound/services';
import {
  addBlockStep,
  chooseSynthStep,
  setSettingStep,
} from '../../../plugins/timbre/timbre-edits';
import { catalog } from '../src/catalog';
import { NO_ASSETS, NO_TOOL_WINDOWS, NO_USER_SETTINGS, startBase } from '../src/start-base';
import { makeTestPlugin, openProject, quietSoundService, readTestFile } from './test-base';

const PLUGINS = ['logic', 'music', 'tools', 'timbre'];
const SOL_4_HZ = 392;

// A stand-in for the sound plugin that writes down each instrument added and each note booked.
function makeRecordingSound() {
  const registered = new Map<string, InstrumentSource>();
  const notes: NoteBooking[] = [];
  const sound: SoundService = {
    ...quietSoundService,
    registerInstrument: (name, source) => registered.set(name, source),
    listInstruments: () => [...registered.keys()],
    listTunedInstruments: () => [...registered.keys()],
    play: (note) => notes.push(note),
  };
  const plugin = makeTestPlugin('sound', [], {
    start(api) {
      api.services.provide('sound', sound);
    },
  });
  return { plugin, registered, notes };
}

async function startWithBell(projectText = readTestFile('projects/timbre-bell.json')) {
  const recording = makeRecordingSound();
  const clock = createTestClock();
  const base = await startBase({
    catalog: [...catalog.filter((entry) => PLUGINS.includes(entry.info.name)), recording.plugin],
    chosen: PLUGINS,
    clock,
    timer: clock,
    presetSettings: {},
    ...NO_USER_SETTINGS,
    ...NO_TOOL_WINDOWS,
    announce: () => undefined,
    notify: () => undefined,
    assets: NO_ASSETS,
    reportError: (error) => {
      throw error;
    },
  });
  openProject(base, projectText);
  return { base, ...recording };
}

test('a custom timbre plays at the right pitch, with its synth and envelope as it was saved', async () => {
  const { base, registered, notes } = await startWithBell();

  await runHeadless(base.runParts, { seed: 1, maxTime: 10 });

  expect(notes.map((note) => note.instrument)).toEqual(['timbre.bell']);
  expect(notes[0]?.hz).toBeCloseTo(SOL_4_HZ, 2);
  expect(registered.get('timbre.bell')).toEqual({
    kind: 'designed-synth',
    design: {
      // The file is from before FM had a harmonicity slot, when it always sounded with 3.
      synth: { kind: 'fm', modulationIndex: 15, harmonicity: 3 },
      partials: [],
      envelope: { attack: 0.05, decay: 0.2, sustain: 0.4, release: 0.3 },
      filters: [],
      effects: [],
    },
  });
});

test('each Timbre tool action undoes in one step', async () => {
  const { base } = await startWithBell();
  const api = base.kernel.apiFor('timbre');
  const before = base.program.read();
  const actions = [
    () => chooseSynthStep(base.program.read(), 't1', 'timbre.duo-synth'),
    () => addBlockStep(base.program.read(), 't1', 'timbre.filter'),
    () =>
      setSettingStep(base.program.read(), 't1', {
        block: 'timbre.envelope',
        slot: 'attack',
        value: 50,
      }),
    () =>
      setSettingStep(base.program.read(), 't1', {
        block: 'timbre.oscillator',
        slot: 'partials',
        value: 2,
      }),
  ];

  for (const makeStep of actions) {
    const beforeAction = base.program.read();
    api.program.apply(makeStep());
    expect(base.program.read()).not.toEqual(beforeAction);
    base.program.undo();
    expect(base.program.read()).toEqual(beforeAction);
  }
  expect(base.program.read()).toEqual(before);
});

test('a change made in the Timbre tool reaches the instrument before the next note', async () => {
  const { base, registered } = await startWithBell();
  const api = base.kernel.apiFor('timbre');

  api.program.apply(chooseSynthStep(base.program.read(), 't1', 'timbre.am-synth'));
  await Promise.resolve();

  expect(registered.get('timbre.bell')).toMatchObject({
    design: { synth: { kind: 'am', harmonicity: 1 } },
  });
});

// The bell with these blocks added, and these values in its envelope.
function bellWithEnvelope(slots: Record<string, unknown>, blocks: Record<string, unknown>): string {
  const project = JSON.parse(readTestFile('projects/timbre-bell.json')) as {
    blocks: Record<string, unknown>;
  }; // The test's own file.
  Object.assign(project.blocks, blocks, { t3: { name: 'timbre.envelope', slots } });
  return JSON.stringify(project);
}

test('a block plugged into a timbre slot is worked out as the project opens', async () => {
  const half = { v1: { name: 'logic.divide', slots: { left: 100, right: 2 } } };
  const slots = { attack: { block: 'v1' }, decay: 20, sustain: 40, release: 30 };
  const { registered } = await startWithBell(bellWithEnvelope(slots, half));

  await vi.waitFor(() => {
    expect(registered.get('timbre.bell')).toMatchObject({
      design: { envelope: { attack: 0.5, decay: 0.2, sustain: 0.4, release: 0.3 } },
    });
  });
});

test('a plugged value is kept to the slot’s limits, and one that fails leaves the default', async () => {
  const values = {
    v1: { name: 'logic.plus', slots: { left: 100, right: 100 } },
    v2: { name: 'logic.divide', slots: { left: 1, right: 0 } },
  };
  const slots = { attack: { block: 'v1' }, decay: { block: 'v2' }, sustain: 40, release: 30 };
  const { registered } = await startWithBell(bellWithEnvelope(slots, values));

  await vi.waitFor(() => {
    expect(registered.get('timbre.bell')).toMatchObject({
      design: { envelope: { attack: 1, decay: 0.5 } },
    });
  });
});

test('an empty effect slot, or one whose plugged block gives nothing, sounds as the block’s own default', async () => {
  const project = JSON.parse(readTestFile('projects/timbre-bell.json')) as {
    blocks: Record<string, unknown>;
  }; // The test's own file.
  Object.assign(project.blocks, {
    t2: { name: 'music.chorus', slots: { rate: null, delay: 5, depth: 70 }, next: 't3' },
    t3: { name: 'music.phaser', slots: { rate: 1, octaves: 3, base: { block: 'v1' } } },
    v1: { name: 'logic.get', slots: { name: 'unknown' } },
  });

  const { registered } = await startWithBell(JSON.stringify(project));

  await vi.waitFor(() => {
    expect(registered.get('timbre.bell')).toMatchObject({
      design: {
        effects: [
          { kind: 'chorus', rateHz: 1.5, delayMs: 5, depth: 70 },
          { kind: 'phaser', rateHz: 1, octaves: 3, baseHz: 392 },
        ],
      },
    });
  });
});
