import type { HeadlessRender, PlainObject, Project, SentMessage } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { exportWith } from './export-base';
import { block, noteOf, projectText, times, withPlug } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { hearMessages, openProject, printedLines, runLive, startTestBase } from './test-base';
import type { TestBase } from './test-base';

const PLUGINS = ['logic', 'stage', 'turtle', 'sound', 'music', 'drums', 'dance', 'export-svg'];
// A quarter note at the starting tempo of 90.
const QUARTER_SECONDS = 2 / 3;
const DRUM = 'dance.when-drum-plays';
const NOTE = 'dance.when-note-plays';

/** A dance stack: its Start block, the drum it waits for, and its blocks. */
type Dance = { start: string; drum?: string; blocks: TestBlock[] };

// The dance stacks are built as actions, then given their real Start block. They come first with `isDanceFirst`.
function danceProject(songs: TestBlock[][], dances: Dance[], isDanceFirst = false): Project {
  const actions = Object.fromEntries(dances.map((dance, index) => [String(index), dance.blocks]));
  // Cast: the text was made just above by projectText, so it is a project.
  const project = JSON.parse(projectText(songs, actions)) as Project;
  for (const saved of Object.values(project.blocks)) {
    const dance = saved.name === 'logic.action' ? dances[Number(saved.slots?.name)] : undefined;
    if (dance === undefined) continue;
    saved.name = dance.start;
    saved.slots = dance.drum === undefined ? {} : { drum: dance.drum };
  }
  if (isDanceFirst) project.stacks.reverse();
  return project;
}

async function open(project: Project): Promise<TestBase> {
  const base = await startTestBase(PLUGINS);
  openProject(base, JSON.stringify(project));
  return base;
}

function renderOpen(base: TestBase, maxTime?: number): Promise<HeadlessRender> {
  const { engine } = base.kernel.apiFor('logic');
  return engine.renderHeadless(base.program.read(), { seed: 1, maxTime });
}

async function render(project: Project, maxTime?: number): Promise<HeadlessRender> {
  const rendered = await renderOpen(await open(project), maxTime);
  expect(rendered.messages.filter(({ name }) => name === 'run.blockFailed')).toEqual([]);
  return rendered;
}

function timesOf(messages: readonly SentMessage[], name = 'logic.printed'): number[] {
  return messages.flatMap((sent) => (sent.name === name ? [sent.runTime ?? -1] : []));
}

function drumOf(value: string, ...drums: string[]): TestBlock {
  return block(
    'music.note',
    { value },
    drums.map((drum) => block('drums.play-drum', { drum })),
  );
}

const say = (words: string) => block('logic.print', { value: words });
const print = (value: string) => withPlug(block('logic.print'), 'value', block(value));
const LOUDNESS = print('dance.music-loudness');
const HEIGHT = print('dance.note-height');
const REST = block('music.note', { value: '1/4' });

test('a note stack starts at the exact time of each note, once for a chord and never for a rest or a drum', async () => {
  const chord = block('music.note', { value: '1/4' }, [
    block('music.pitch', { pitch: { name: 'do', octave: 4 } }),
    block('music.pitch', { pitch: { name: 'mi', octave: 4 } }),
  ]);
  const song = [noteOf('1/4'), REST, chord, drumOf('1/4', 'kick'), noteOf('1/4')];

  const { messages } = await render(danceProject([song], [{ start: NOTE, blocks: [say('note')] }]));

  const starts = [0, 2, 4].map((beat) => beat * QUARTER_SECONDS);
  expect(timesOf(messages)).toEqual(starts.map((start) => expect.closeTo(start, 9) as number));
});

test('a drum stack starts for its kind of drum, and any drum starts the one that waits for any', async () => {
  const song = [
    drumOf('1/4', 'kick', 'soft-snare'),
    drumOf('1/4', 'taiko'),
    drumOf('1/4', 'hard-snare'),
    noteOf('1/4'),
  ];
  const dances = ['any', 'kick', 'snare', 'bell'].map((drum) => ({
    start: DRUM,
    drum,
    blocks: [say(drum)],
  }));

  const { messages } = await render(danceProject([song], dances));

  expect(printedLines(messages)).toEqual(['any', 'kick', 'snare', 'any', 'any', 'snare']);
});

test('notes a tie joins start a note stack once, and a pitch it holds on starts none', async () => {
  const chord = block('music.note', { value: '1/4' }, [
    block('music.pitch', { pitch: { name: 'la', octave: 4 } }),
    block('music.pitch', { pitch: { name: 'do', octave: 4 } }),
  ]);
  const joined = [noteOf('1/4'), noteOf('1/4'), chord, noteOf('1/4', 'la')];
  const song = [block('music.tie', {}, joined)];

  const { messages } = await render(danceProject([song], [{ start: NOTE, blocks: [HEIGHT] }]));

  expect(timesOf(messages)).toEqual([0, expect.closeTo(2 * QUARTER_SECONDS, 9)]);
});

test('a muted stack, or one left out by a solo, starts no dance and makes no loudness', async () => {
  const dances = [{ start: NOTE, blocks: [LOUDNESS, HEIGHT] }];
  const project = danceProject([[noteOf('1/4')], [REST]], dances);
  const [song, other] = project.stacks.map(({ top }) => top);

  const silences: PlainObject[] = [{ muted: [song ?? ''] }, { soloed: [other ?? ''] }];
  for (const data of silences) {
    const { messages } = await render({ ...project, pluginData: { music: data } });

    expect(printedLines(messages)).toEqual([]);
  }
});

test('loudness is the same whether the dance stack or the song stack comes first, inside a tie too', async () => {
  const songs = [
    times(4, noteOf('1/4')),
    [block('music.tie', {}, [noteOf('1/4', 'do'), noteOf('1/4', 're'), noteOf('1/4', 'mi')])],
  ];
  const reader = [
    block('logic.repeat', { times: 3 }, [
      LOUDNESS,
      HEIGHT,
      block('music.wait-beats', { beats: 1 }),
    ]),
  ];
  const lines: string[][] = [];
  for (const song of songs) {
    for (const stacks of [
      [song, reader],
      [reader, song],
    ]) {
      const { messages } = await render(danceProject(stacks, []));
      lines.push(printedLines(messages).map(String));
    }
  }

  // Each beat starts a note of volume 50, and the reader hears it at that same moment.
  const loudness = lines.map((printed) => printed.filter((_line, index) => index % 2 === 0));
  expect(loudness).toEqual(lines.map(() => ['50', '50', '50']));
  expect(lines[0]).toEqual(lines[1]);
  expect(lines[2]).toEqual(lines[3]);
});

test('loudness starts at the volume of the note in the mix, falls evenly, and is 0 when it ends', async () => {
  const half = block('logic.wait', { seconds: QUARTER_SECONDS / 2 });
  const reader = [LOUDNESS, half, LOUDNESS, half, LOUDNESS];
  const project = danceProject([[noteOf('1/4')], reader], []);
  project.pluginData = { music: { stackVolumes: { [project.stacks[0]?.top ?? '']: 50 } } };

  const { messages } = await render(project);

  expect(printedLines(messages).map(Number)).toEqual([25, expect.closeTo(12.5, 1), 0]);
});

test('height is 40 at C4 and 20 more an octave up, and the highest note of a moment counts', async () => {
  const low = [noteOf('1/4', 'do', 4), noteOf('1/4', 'do', 3)];
  const high = [REST, noteOf('1/4', 'do', 5)];

  for (const songs of [
    [low, high],
    [high, low],
  ]) {
    const { messages } = await render(danceProject(songs, [{ start: NOTE, blocks: [HEIGHT] }]));

    const heights = printedLines(messages).map(Number);
    expect(heights).toEqual([expect.closeTo(40, 1), expect.closeTo(60, 1)]);
  }
});

test('dance stacks that play drums themselves start neither themselves nor each other', async () => {
  const dances = [
    { start: DRUM, drum: 'kick', blocks: [say('kick'), drumOf('1/8', 'snare')] },
    { start: DRUM, drum: 'snare', blocks: [say('snare'), drumOf('1/8', 'kick')] },
    { start: DRUM, drum: 'any', blocks: [say('any'), block('logic.broadcast', { name: 'go' })] },
    { start: 'logic.when-i-receive', blocks: [drumOf('1/8', 'kick')] },
  ];
  const project = danceProject([times(2, drumOf('1/4', 'kick'))], dances);
  const receiver = Object.values(project.blocks).find(({ name }) => name.endsWith('i-receive'));
  if (receiver !== undefined) receiver.slots = { name: 'go' };

  const { messages, endReason } = await render(project);

  expect(printedLines(messages)).toEqual(['kick', 'any', 'kick', 'any']);
  expect(endReason).toBe('finished');
});

test('a note that comes while a stack still draws starts it again from the top', async () => {
  const slow = [say('top'), block('logic.wait', { seconds: 1 }), say('end')];

  const { messages } = await render(
    danceProject([times(3, noteOf('1/4'))], [{ start: NOTE, blocks: slow }]),
  );

  expect(printedLines(messages)).toEqual(['top', 'top', 'top', 'end']);
});

test('an action that calls itself and reads loudness, with no wait, still lets run time move on', async () => {
  const project = danceProject(
    [[noteOf('1/4')], [block('logic.do', { name: '0' })]],
    [{ start: 'logic.action', blocks: [LOUDNESS, block('logic.do', { name: '0' })] }],
  );
  const action = Object.values(project.blocks).find(({ name }) => name === 'logic.action');
  if (action !== undefined) action.slots = { name: '0' };

  const { endReason } = await render(project, 0.05);

  expect(endReason).toBe('timeLimit');
});

test('a thousand notes a second start a thousand dances, and Play ends when the music does', async () => {
  const song = [block('logic.repeat', { times: 1000 }, [noteOf('1/2667')])];
  const project = danceProject([song], [{ start: NOTE, blocks: [say('note')] }]);

  const { messages, endReason } = await render(project);

  expect(timesOf(messages)).toHaveLength(1000);
  expect(endReason).toBe('finished');
});

const STEP = [
  withPlug(block('turtle.set-pen-size'), 'size', block('dance.music-loudness')),
  withPlug(block('turtle.set-hue'), 'hue', block('dance.note-height')),
  block('turtle.forward', { steps: 20 }),
  block('turtle.right', { degrees: 30 }),
];
const DRAWING_SONG = danceProject(
  [
    [noteOf('1/4', 'do'), noteOf('1/8', 'la'), noteOf('1/8', 'mi', 5)],
    times(4, drumOf('1/8', 'kick')),
  ],
  [
    { start: NOTE, blocks: STEP },
    { start: DRUM, drum: 'kick', blocks: [LOUDNESS, ...STEP] },
  ],
);

test('Play finishes with the music, and moves and prints just what an export does, at the same run times', async () => {
  const base = await open(DRAWING_SONG);
  const live = ['turtle.moved', 'logic.printed'].map((name) => hearMessages(base, name));
  await runLive(base);

  const exported = await renderOpen(base);

  const facts = (sent: readonly SentMessage[]) => sent.map(({ data, runTime }) => [data, runTime]);
  const exportedOf = (name: string) => exported.messages.filter((sent) => sent.name === name);
  expect(live[0]).toHaveLength(14);
  expect(facts(live[0] ?? [])).toEqual(facts(exportedOf('turtle.moved')));
  expect(facts(live[1] ?? [])).toEqual(facts(exportedOf('logic.printed')));
});

test('the picture of a dance is the same every time, with a line for each note and drum', async () => {
  const base = await open(DRAWING_SONG);
  const pictures: string[] = [];
  for (let time = 0; time < 2; time++) {
    const { bytes } = await exportWith(base, 'export-svg.svg');
    pictures.push(new TextDecoder().decode(bytes));
  }

  expect(pictures[0]).toBe(pictures[1]);
  expect(pictures[0]?.match(/<(line|polyline|path)/g)).toHaveLength(7);
});

test('tapping a dance stack runs it once, and it no longer hears the song before', async () => {
  const dance = [LOUDNESS, HEIGHT, drumOf('1/4', 'kick')];
  const base = await open(danceProject([[noteOf('4')]], [{ start: NOTE, blocks: dance }]));
  const printed = hearMessages(base, 'logic.printed');
  await base.engine.play(1);
  base.clock.advance(0.5);
  base.engine.stop();
  await Promise.resolve();
  printed.length = 0;

  await base.engine.clickStack(base.program.read().stacks[1]?.top ?? '', 1);
  for (let tick = 0; tick < 100; tick++) base.clock.advance(0.025);
  await Promise.resolve();

  expect(printedLines(printed)).toEqual(['0', '0']);
  expect(base.engine.status()).toBe('stopped');
});

test('in a song that swings, a dance starts when the note is heard', async () => {
  const project = danceProject([times(4, noteOf('1/8'))], [{ start: NOTE, blocks: [say('note')] }]);

  const { messages } = await render({ ...project, settings: { music: { swing: 100 } } });

  const heardAt = [0, 2 / 3, 1, 5 / 3].map((beat) => beat * QUARTER_SECONDS);
  expect(timesOf(messages)).toEqual(heardAt.map((at) => expect.closeTo(at, 9) as number));
});
