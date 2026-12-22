// @vitest-environment happy-dom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type {
  HeadlessRender,
  PlainValue,
  PluginContents,
  Project,
  ProjectBlock,
  SentMessage,
  ToolWindow,
} from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { StatisticsView } from '../tools/statistics-view';

afterEach(cleanup);

// The other plugins' words, as their own text files give them: only the titles these tests show.
const OTHER_PLUGINS = {
  music: { title: 'Music' },
  logic: { title: 'Logic' },
  turtle: { title: 'Turtle' },
};

function findEnglish(fullKey: string): string {
  let found: PlainValue = { statistics: english, ...OTHER_PLUGINS };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

const TOOL_WINDOW: ToolWindow = makeToolWindowStandIn();

function projectOf(blocks: Record<string, ProjectBlock>): Project {
  const project = { format: 1, id: 'p1', title: '', created: '', modified: '', app: '' };
  return { ...project, plugins: [], settings: {}, pluginData: {}, assets: [], stacks: [], blocks };
}

function renderOf(messages: SentMessage[], ending: Partial<HeadlessRender> = {}): HeadlessRender {
  return { bookings: [], messages, endReason: 'finished', endTime: 2, ...ending };
}

// A stand-in for music: one block in the Ornament palette, and a project that starts in 6/8.
const MUSIC: PluginContents = {
  palettes: [{ name: 'ornament', color: 'ornament' }],
  blocks: [{ name: 'staccato', palette: 'ornament', shape: 'command', run: () => undefined }],
  start: (api) => {
    const meter = { beatsPerBar: 6, beatValue: { top: 1, bottom: 8 } };
    api.services.provide('music.settings', { startingMusic: () => ({ meter }) });
  },
};

/** What the fake base holds: the project the tool reads, the render it gets, and what it announced. */
type FakeBase = { project: Project; render: HeadlessRender; announced: string[] };

async function showStatistics(fake: FakeBase) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.announce = (words) => {
    fake.announced.push(words);
  };
  base.program = { ...base.program, read: () => fake.project };
  base.engine = { ...base.engine, renderHeadless: () => Promise.resolve(fake.render) };
  const tools = { name: 'tools', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      {
        info: { ...tools, needs: [] },
        load: () => Promise.resolve({ palettes: [{ name: 'tools', color: 'tools' }] }),
      },
      { info: { ...tools, name: 'music', needs: [] }, load: () => Promise.resolve(MUSIC) },
    ],
    chosen: [info.name, 'music'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  await act(async () => {
    render(<StatisticsView api={kernel.apiFor('statistics')} toolWindow={TOOL_WINDOW} />);
    await Promise.resolve();
  });
}

const MELODY = projectOf({
  s1: { name: 'logic.start' },
  n1: { name: 'music.note' },
  p1: { name: 'music.pitch' },
  x1: { name: 'other.thing' },
});

const PLAYED: SentMessage[] = [
  { name: 'music.notePlayed', data: { pitches: ['sol 4'], hz: [392], drums: ['snare drum'] } },
  { name: 'music.notePlayed', data: { pitches: ['do 5'], hz: [523.25], drums: [] } },
  {
    name: 'turtle.moved',
    data: { kind: 'forward', from: { x: 0, y: 0 }, to: { x: 0, y: 100 }, isPenDown: true },
  },
];

function fakeOf(project: Project, render: HeadlessRender): FakeBase {
  return { project, render, announced: [] };
}

test('the chart has a bar for each plugin, labelled by its title, most blocks first', async () => {
  await showStatistics(fakeOf(MELODY, renderOf([])));

  const labels = [...document.querySelectorAll('svg.statistics-chart text')].map(
    (text) => text.textContent,
  );
  expect(labels).toEqual(['Music', '2', 'Logic', '1', 'other', '1']);
  expect(document.querySelectorAll('svg.statistics-chart rect')).toHaveLength(3);
});

test('screen readers get the same numbers as a table', async () => {
  await showStatistics(fakeOf(MELODY, renderOf([])));

  const table = screen.getByRole('table', { name: 'Blocks from each plugin' });
  const rows = within(table)
    .getAllByRole('row')
    .map((row) => row.textContent);
  expect(rows).toEqual(['PluginBlocks', 'Music2', 'Logic1', 'other1']);
});

test('the numbers say what the run played and drew', async () => {
  await showStatistics(fakeOf(MELODY, renderOf(PLAYED)));

  const lines = screen.getAllByRole('listitem').map((line) => line.textContent);
  expect(lines).toEqual([
    'Notes played: 2',
    'Lowest note: sol 4',
    'Highest note: do 5',
    'Note names used: sol, do',
    'Drum hits: 1',
    'Turtles moved: 100 steps',
    'Turtles drew: 100 steps',
    'Run length: 2.0 seconds',
  ]);
});

test('the numbers say how many rests were played, and how many notes were in duplets', async () => {
  const half = { hz: [392], drums: [], thread: 1, noteValue: '3/16' };
  const messages = [
    { ...half, pitches: ['sol 4'], wholeNotesPlayed: '0' },
    { ...half, pitches: ['sol 4'], wholeNotesPlayed: '3/16' },
    { ...half, pitches: [], hz: [], noteValue: '1/4', wholeNotesPlayed: '3/8' },
  ].map((data) => ({ name: 'music.notePlayed', data }));
  await showStatistics(fakeOf(MELODY, renderOf(messages)));

  const lines = screen.getAllByRole('listitem').map((line) => line.textContent);
  expect(lines).toContain('Rests: 1');
  expect(lines).toContain('Notes in duplets: 2');
});

test('blocks from the Ornament palette are counted, and a project with none has no such line', async () => {
  const staccatos = { s1: { name: 'music.staccato' }, s2: { name: 'music.staccato' } };
  await showStatistics(fakeOf(projectOf(staccatos), renderOf([])));
  expect(screen.getByText('Ornament blocks:', { exact: false }).textContent).toContain('2');

  cleanup();
  await showStatistics(fakeOf(MELODY, renderOf([])));
  expect(screen.queryByText('Ornament blocks:', { exact: false })).toBeNull();
});

test('an empty project and a silent run say there is nothing to count', async () => {
  await showStatistics(fakeOf(projectOf({}), renderOf([], { endTime: 0 })));

  expect(screen.getByText(/No blocks yet/)).not.toBeNull();
  expect(document.querySelector('svg.statistics-chart')).toBeNull();
  const lines = screen.getAllByRole('listitem').map((line) => line.textContent);
  expect(lines).toEqual([
    'No notes played',
    'No drum hits',
    'No turtle moves',
    'Run length: 0.0 seconds',
  ]);
});

test('a run cut at the time limit says only the start is counted', async () => {
  await showStatistics(fakeOf(MELODY, renderOf(PLAYED, { endReason: 'timeLimit' })));

  expect(screen.getByText(/more than 600 seconds/)).not.toBeNull();
});

test('a run with an error says some of it may be missing', async () => {
  await showStatistics(fakeOf(MELODY, renderOf(PLAYED, { endReason: 'error' })));

  expect(screen.getByText(/A block had an error/)).not.toBeNull();
});

test('Refresh counts the changed project again and says when it is done', async () => {
  const fake = fakeOf(MELODY, renderOf([]));
  await showStatistics(fake);

  fake.project = projectOf({ t1: { name: 'turtle.forward' } });
  fake.render = renderOf(PLAYED);
  act(() => {
    screen.getByRole('button', { name: 'Refresh' }).click();
  });
  await screen.findByText('Notes played:', { exact: false });

  const labels = [...document.querySelectorAll('svg.statistics-chart text')].map(
    (text) => text.textContent,
  );
  expect(labels).toEqual(['Turtle', '1']);
  expect(fake.announced).toEqual(['Statistics updated.', 'Statistics updated.']);
});

test('the status line says how many blocks were counted once the run is done', async () => {
  await showStatistics(fakeOf(MELODY, renderOf(PLAYED)));

  expect(await screen.findByText('4 blocks in the project')).not.toBeNull();
});

test('the rubric chart lists all eleven areas for screen readers', async () => {
  await showStatistics(fakeOf(MELODY, renderOf([])));

  const table = screen.getByRole('table', { name: 'How many kinds of block from each area' });
  expect(within(table).getAllByRole('row')).toHaveLength(11);
});
