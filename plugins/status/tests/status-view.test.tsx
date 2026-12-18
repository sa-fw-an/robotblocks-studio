// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type {
  PlainValue,
  PluginApi,
  Project,
  ProjectBlock,
  ThreadStatus,
  ToolWindow,
} from '@rbs/plugin-api';
import type { FoundBlock } from '../../tools/services';
import { afterEach, expect, test, vi } from 'vitest';
import contents from '../main';
import info from '../plugin';
import { StatusView } from '../status-view';
import english from '../text/en.json' with { type: 'json' };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function findEnglish(fullKey: string): string {
  let found: PlainValue = { status: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

const TOOL_WINDOW: ToolWindow = {
  ...makeToolWindowStandIn(),
  openedFrom: 'tool1',
};

function projectOf(blocks: Record<string, ProjectBlock>): Project {
  const project = { format: 1, id: 'p1', title: '', created: '', modified: '', app: '' };
  return { ...project, plugins: [], settings: {}, pluginData: {}, assets: [], stacks: [], blocks };
}

// The blocks inside the status block, as the tools service lists them, and every block they plug in.
type Setup = { inside: FoundBlock[]; blocks: Record<string, ProjectBlock> };

// The engine's thread list, which a test changes between screen refreshes.
async function showStatus(
  threads: { now: ThreadStatus[] },
  setup: Setup = { inside: [], blocks: {} },
  pitchNames?: PitchNames,
) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.engine = { ...base.engine, listThreads: () => threads.now };
  base.program = { ...base.program, read: () => projectOf(setup.blocks) };
  const tools = { name: 'tools', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const listSetup = () => setup.inside;
  const start = (api: PluginApi) => {
    api.services.provide('tools', { listSetup });
  };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      { info: { ...tools, needs: [] }, load: () => Promise.resolve({ start }) },
      {
        info: { ...tools, name: 'music', needs: [] },
        load: () => Promise.resolve(musicStandIn(pitchNames ?? 'letters')),
      },
    ],
    chosen: pitchNames === undefined ? [info.name] : [info.name, 'music'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  render(<StatusView api={kernel.apiFor('status')} toolWindow={TOOL_WINDOW} />);
}

const LETTER_STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const C_MAJOR_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'].map((name) => ({ name, octave: 4 }));

// The pitch-names setting, which the stand-in for music's words follows.
type PitchNames = 'letters' | 'solfege';

const SOLFEGE: Record<string, string> = {
  C: 'do',
  D: 're',
  E: 'mi',
  F: 'fa',
  G: 'sol',
  A: 'la',
  B: 'ti',
};

function pitchWordsIn(pitchNames: PitchNames, pitch: { name: string; octave: number }): string {
  const letter = pitch.name.charAt(0);
  const base = pitchNames === 'solfege' ? (SOLFEGE[letter] ?? letter) : letter;
  const signs = pitch.name.slice(1).replaceAll('b', '♭').replaceAll('#', '♯');
  return `${base}${signs} ${String(pitch.octave)}`;
}

// A stand-in for music's services: the project in C major, and pitch names in letters or solfège.
const musicStandIn = (pitchNames: PitchNames) => ({
  start(api: PluginApi) {
    api.services.provide('music.pitches', {
      semitonesOf: ({ name, octave }: { name: string; octave: number }) =>
        (LETTER_STEPS[name.charAt(0)] ?? 0) + (name.endsWith('b') ? -1 : 0) + 12 * octave,
    });
    api.services.provide('music.key', {
      scaleNotes: () => C_MAJOR_NOTES,
      spellInProjectKey: () => ({ name: 'C', octave: 4 }),
    });
    api.services.provide('music.modes', {
      listModes: () => [{ name: 'minor', semitones: [0, 2, 3, 5, 7, 8, 10] }],
    });
    api.services.provide('music.words', {
      pitchWords: (pitch: { name: string; octave: number }) => pitchWordsIn(pitchNames, pitch),
    });
  },
});

// What a thread sounds now: its note's start, the pitches right before it, and its key.
type Playing = { since?: number; before?: number[]; key?: PlainValue };

// A thread that sounds these pitches, as semitones above C0, now.
function playing(id: number, semitones: number[], more: Playing = {}): ThreadStatus {
  const sounding = { semitones, since: more.since ?? 0, before: more.before ?? [] };
  const fields = { 'music.sounding': sounding, 'music.key': more.key ?? null };
  return { id, name: `voice ${id}`, stack: `s${id}`, home: `s${id}`, time: 0, fields };
}

function harmonyRowText(): string | null {
  return screen.getByText('Harmony').nextElementSibling?.textContent ?? null;
}

const DRUMMER: ThreadStatus = {
  id: 1,
  name: 'drummer',
  stack: 's1',
  home: 's1',
  time: 2.25,
  fields: { 'music.tempo': null, 'music.lastPitch': { name: 'sol', octave: 4 }, 'other.speed': 3 },
};

test('with nothing running, the tool says so', async () => {
  await showStatus({ now: [] });

  expect(screen.getByText(/Nothing is running/)).not.toBeNull();
});

test('each running thread is a row, with its run time and the fields plugins list in showInStatus', async () => {
  await showStatus({ now: [DRUMMER] });

  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
  const cells = screen.getAllByRole('cell').map((cell) => cell.textContent);
  expect(headers).toEqual(['Turtle', 'Time (s)', 'Tempo', 'Last pitch', 'speed']);
  expect(screen.getByRole('rowheader').textContent).toBe('drummer');
  expect(cells).toEqual(['2.3', '–', 'sol 4', '3']);
});

test('the table follows the run a few times a second', async () => {
  vi.useFakeTimers();
  const threads = { now: [DRUMMER] };
  await showStatus(threads);

  threads.now = [{ ...DRUMMER, fields: { 'music.tempo': 120 } }];
  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['2.3', '120']);
});

function printOf(id: string, plugged: string): FoundBlock {
  return { id, block: { name: 'logic.print', slots: { value: { block: plugged } } } };
}

const PICKED: Setup = {
  inside: [printOf('p1', 'v1'), printOf('p2', 'v2'), printOf('p3', 'value3')],
  blocks: {
    v1: { name: 'logic.get', slots: { name: 'Score' } },
    v2: { name: 'turtle.x' },
    value3: { name: 'music.current-pitch' },
  },
};

test('the print blocks inside the status block pick the columns: a variable, x and the last pitch', async () => {
  await showStatus({ now: [DRUMMER] }, PICKED);

  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
  expect(headers).toEqual(['Turtle', 'Time (s)', 'Score', 'x', 'Last pitch']);
});

test('beat-count and bar-count pick the beat and bar music gives', async () => {
  const fields = { 'music.beat': { top: 3, bottom: 1 }, 'music.bar': 2 };
  await showStatus(
    { now: [{ ...DRUMMER, fields }] },
    {
      inside: [printOf('p1', 'b1'), printOf('p2', 'b2')],
      blocks: { b1: { name: 'music.beat-count' }, b2: { name: 'music.bar-count' } },
    },
  );

  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
  expect(headers).toEqual(['Turtle', 'Time (s)', 'Beat', 'Bar']);
  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['2.3', '3', '2']);
});

test('the picked columns follow the run while it plays', async () => {
  vi.useFakeTimers();
  const threads = { now: [{ ...DRUMMER, fields: { 'logic.score': 1, 'turtle.x': 0 } }] };
  await showStatus(threads, PICKED);

  threads.now = [{ ...DRUMMER, fields: { 'logic.score': 4, 'turtle.x': 50 } }];
  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
    '2.3',
    '4',
    '50',
    '',
  ]);
});

test('the Harmony row names the chord all threads sound now, its numeral in the key and if it is consonant', async () => {
  await showStatus({ now: [playing(1, [43]), playing(2, [47, 50, 53])] }, undefined, 'letters');

  expect(harmonyRowText()).toBe('G7 · V7 · dissonant');
});

test('the Harmony row hears the chord in the first thread’s own key: D F A is iv in A minor', async () => {
  const aMinor = { tonic: 'A', mode: 'minor' };
  await showStatus(
    { now: [playing(1, [50], { key: aMinor }), playing(2, [53, 57])] },
    undefined,
    'letters',
  );

  expect(harmonyRowText()).toBe('Dm · iv · consonant');
});

test('the Harmony row warns of parallel fifths when two threads move from one fifth to the next', async () => {
  const fifthUp = [
    playing(1, [38], { since: 1, before: [36] }),
    playing(2, [45], { since: 1, before: [43] }),
  ];
  await showStatus({ now: fifthUp }, undefined, 'letters');

  expect(harmonyRowText()).toBe('consonant · parallel fifths');
});

test('a thread holding its note is heard holding it: one voice moving makes no parallel', async () => {
  const holding = [playing(1, [36]), playing(2, [45], { since: 1, before: [43] })];
  await showStatus({ now: holding }, undefined, 'letters');

  expect(harmonyRowText()).toBe('consonant');
});

test('the warnings compare chords that follow each other, not two screen refreshes with a short chord between', async () => {
  vi.useFakeTimers();
  const threads = { now: [playing(1, [36]), playing(2, [43])] };
  await showStatus(threads, undefined, 'letters');

  // A short C3 B3 sounded between the refreshes, so D3 A3 follows a seventh in contrary motion.
  threads.now = [
    playing(1, [38], { since: 1, before: [36] }),
    playing(2, [45], { since: 1, before: [47] }),
  ];
  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(harmonyRowText()).toBe('consonant');
});

test('a chord is spelled in the key it is heard in: B♭ D F in C major is B♭, not A♯', async () => {
  await showStatus({ now: [playing(1, [46]), playing(2, [50, 53])] }, undefined, 'letters');

  expect(harmonyRowText()).toBe('B♭ · ♭VII · consonant');
});

test('with solfège pitch names, B♭ D F in C major is named ti♭', async () => {
  await showStatus({ now: [playing(1, [46]), playing(2, [50, 53])] }, undefined, 'solfege');

  expect(harmonyRowText()).toBe('ti♭ · ♭VII · consonant');
});

test('a chord is spelled in the first thread’s own key: E♭ G B♭ in E♭ major is E♭ and I', async () => {
  const eFlatMajor = { tonic: 'Eb', mode: 'major' };
  await showStatus(
    { now: [playing(1, [51], { key: eFlatMajor }), playing(2, [55, 58])] },
    undefined,
    'letters',
  );

  expect(harmonyRowText()).toBe('E♭ · I · consonant');
});

test('without music, there is no Harmony row', async () => {
  await showStatus({ now: [DRUMMER] });

  expect(screen.queryByText('Harmony')).toBeNull();
});

test('with music, the default columns stay the same: the sounding pitches show only in the Harmony row', async () => {
  const drummer = {
    ...DRUMMER,
    fields: { ...DRUMMER.fields, 'music.sounding': { semitones: [55], since: 0, before: [] } },
  };
  await showStatus({ now: [drummer] }, undefined, 'letters');

  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
  expect(headers).toEqual(['Turtle', 'Time (s)', 'Tempo', 'Last pitch', 'speed']);
});

test('a variable column finds the variable whatever spaces sit between its words, as logic keeps it', async () => {
  vi.useFakeTimers();
  const spaced = {
    ...PICKED,
    blocks: { ...PICKED.blocks, v1: { name: 'logic.get', slots: { name: 'My  Score' } } },
  };
  const threads = { now: [{ ...DRUMMER, fields: { 'logic.my score': 7 } }] };
  await showStatus(threads, spaced);

  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['2.3', '7', '', '']);
});

test('with nothing running, the status line says to press Play', async () => {
  await showStatus({ now: [] });

  expect(screen.getByRole('status').textContent).toBe('Press Play to watch the values change.');
});

test('while threads run, the status line says the values follow the run', async () => {
  await showStatus({ now: [DRUMMER] });

  expect(screen.getByRole('status').textContent).toContain('Running');
});
