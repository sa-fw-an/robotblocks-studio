import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createEngine, createTestClock, LOOK_AHEAD_SECONDS } from '../src/index';
import type { EnginePlugin, RunMessage, TestClock } from '../src/index';
import { makeProject, makeRunParts, saidWords } from './test-program';

const TICK_SECONDS = 0.025;

// A tick stops early after a few ms of page time, so a busy computer could split one tick in two.
beforeEach(() => {
  vi.spyOn(performance, 'now').mockReturnValue(0);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// A search gets its plugins ready before it looks, which takes a few promises.
function promisesDone(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

// Lets a block be found, which needs ticks of its own while the page time moves.
async function letItFind(clock: TestClock, ticks: number): Promise<void> {
  for (let tick = 0; tick < ticks; tick++) {
    await promisesDone();
    clock.advance(0);
  }
}

/** What a booking service would sound: the words said, at a clock time. */
type Heard = { words: unknown; at: number };

// Each `say` stands for a sound, booked as a service books one: not at all when the run skips its time.
function startSong(first: Project, extraPlugins: EnginePlugin[] = []) {
  let project = first;
  const clock = createTestClock();
  const messages: RunMessage[] = [];
  const heard: Heard[] = [];
  const engine = createEngine({
    ...makeRunParts(() => project, extraPlugins),
    clock,
    timer: clock,
    sendMessage: (message) => {
      messages.push(message);
      const { runTime = 0 } = message;
      if (message.name !== 'test.said' || engine.time.isSkipped(runTime)) return;
      heard.push({ words: message.data, at: engine.time.toClockTime(runTime) });
    },
  });
  const tickFor = async (seconds: number): Promise<void> => {
    for (let tick = 1; tick <= Math.round(seconds / TICK_SECONDS); tick++) {
      clock.advance(TICK_SECONDS);
      await promisesDone();
    }
  };
  const edit = (next: Project): void => {
    project = next;
    engine.checkRunningBlocks();
  };
  const playFrom = (block: BlockId, isLooping = false) =>
    engine.playFrom({ block, seed: 1, isLooping });
  return { engine, clock, messages, heard, tickFor, edit, playFrom };
}

type Said = { words: string; seconds: number };

// One stack that says each word, then waits.
function listSaid(prefix: string, said: readonly Said[]): Project['blocks'] {
  const blocks: Project['blocks'] = {
    [prefix]: { name: 'test.start', inside: { do: `${prefix}1` } },
  };
  for (const [index, { words, seconds }] of said.entries()) {
    const place = index + 1;
    const next = place < said.length ? `${prefix}${String(place + 1)}` : undefined;
    blocks[`${prefix}${String(place)}`] = {
      name: 'test.repeat',
      slots: { times: 1 },
      inside: { do: `${prefix}${String(place)}say` },
      next,
    };
    blocks[`${prefix}${String(place)}say`] = {
      name: 'test.say',
      slots: { words },
      next: `${prefix}${String(place)}wait`,
    };
    blocks[`${prefix}${String(place)}wait`] = { name: 'test.wait', slots: { seconds } };
  }
  return blocks;
}

const inTenths = (words: string[], seconds: number): Said[] =>
  words.map((word) => ({ words: word, seconds }));

// Two stacks in step: `a` has 4 parts of 0.3 s, and `b` 12 of 0.1 s, whose sum has a rounding error.
function makeSong(third = 0.3): Project {
  const long = [
    { words: 'A1', seconds: 0.3 },
    { words: 'A2', seconds: 0.3 },
    { words: 'A3', seconds: third },
    { words: 'A4', seconds: 0.3 },
  ];
  const short = inTenths(
    Array.from({ length: 12 }, (_unused, index) => `b${String(index + 1)}`),
    0.1,
  );
  return makeProject({ ...listSaid('a', long), ...listSaid('b', short) }, ['a', 'b']);
}

function wordsOf(heard: readonly Heard[]): unknown[] {
  return heard.map(({ words }) => words);
}

test('the first sound is the block, a look-ahead from now, with every stack in step', async () => {
  const { heard, clock, tickFor, playFrom } = startSong(makeSong());
  clock.advance(3);

  expect(await playFrom('a3')).toBe('playing');
  await tickFor(1);

  expect(wordsOf(heard)).toEqual(['A3', 'b7', 'b8', 'b9', 'A4', 'b10', 'b11', 'b12']);
  const start = 3 + LOOK_AHEAD_SECONDS;
  const times = [0, 0, 0.1, 0.2, 0.3, 0.3, 0.4, 0.5].map((seconds) => start + seconds);
  for (const [index, { at }] of heard.entries()) expect(at).toBeCloseTo(times[index] ?? NaN, 9);
});

test('what comes before the block really runs, so memory and random numbers are as from Play', async () => {
  const randomSay = { name: 'test.say', slots: { words: { block: 'r1' } } };
  const project = makeProject(
    {
      s: { name: 'test.start', inside: { do: 'n1' } },
      n1: { name: 'test.addToTotal', next: 'r' },
      r: { ...randomSay, next: 'w' },
      r1: { name: 'test.random' },
      w: { name: 'test.wait', slots: { seconds: 5 }, next: 'n2' },
      n2: { name: 'test.addToTotal', next: 'r2' },
      r2: { name: 'test.say', slots: { words: { block: 'r3' } } },
      r3: { name: 'test.random' },
    },
    ['s'],
  );
  const whole = startSong(project);
  await whole.engine.play(1);
  await whole.tickFor(6);
  const partway = startSong(project);
  await partway.playFrom('n2');
  await partway.tickFor(1);

  expect(wordsOf(partway.heard)).toEqual(wordsOf(whole.heard).slice(2));
  expect(partway.heard[0]?.words).toBe(2);
});

test('a looped block plays its passes exactly one after another', async () => {
  const { heard, tickFor, playFrom, engine } = startSong(makeSong());

  expect(await playFrom('a2', true)).toBe('playing');
  await tickFor(3.2);

  expect(engine.loopedBlock()).toBe('a2');
  expect(wordsOf(heard).slice(0, 8)).toEqual(['A2', 'b4', 'b5', 'b6', 'A2', 'b4', 'b5', 'b6']);
  const starts = heard.filter(({ words }) => words === 'A2');
  expect(starts.length).toBeGreaterThanOrEqual(10);
  for (const [pass, { at }] of starts.entries()) {
    expect(at).toBeCloseTo(LOOK_AHEAD_SECONDS + pass * 0.3, 9);
  }
  expect(new Set(wordsOf(heard))).toEqual(new Set(['A2', 'b4', 'b5', 'b6']));
});

test('an edit is heard on the next pass, which gets its new length', async () => {
  const { heard, tickFor, playFrom, edit } = startSong(makeSong());
  await playFrom('a3', true);
  await tickFor(0.2);

  edit(makeSong(0.5));
  await tickFor(1.6);

  const starts = heard.filter(({ words }) => words === 'A3').map(({ at }) => at);
  const lengths = starts.slice(1).map((at, index) => at - (starts[index] ?? NaN));
  expect(lengths[0]).toBeCloseTo(0.3, 9);
  for (const length of lengths.slice(1)) expect(length).toBeCloseTo(0.5, 9);
  expect(lengths.length).toBeGreaterThanOrEqual(3);
});

test('after a slow catch-up the first sound still gets its whole look-ahead', async () => {
  const { heard, clock, playFrom, tickFor } = startSong(makeSong());
  let pageTime = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => (pageTime += 21));
  void playFrom('a4');
  while (heard.length === 0 && clock.now() < 5) await tickFor(TICK_SECONDS);

  // The search, then the catch-up, each took longer than one look-ahead.
  expect(clock.now()).toBeGreaterThan(2 * LOOK_AHEAD_SECONDS);
  expect((heard[0]?.at ?? NaN) - clock.now()).toBeCloseTo(LOOK_AHEAD_SECONDS, 9);
});

test('a slow catch-up begins the next pass earlier, so it is still on time', async () => {
  const { heard, clock, playFrom, tickFor } = startSong(makeSong());
  // Every look at the page time takes 6 ms, so running through what comes before needs several ticks.
  let pageTime = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => (pageTime += 6));
  await Promise.all([playFrom('a4', true), letItFind(clock, 100)]);
  await tickFor(3);

  const starts = heard.filter(({ words }) => words === 'A4').map(({ at }) => at);
  expect(starts.length).toBeGreaterThan(5);
  const lengths = starts.slice(1).map((at, index) => at - (starts[index] ?? NaN));
  for (const length of lengths.slice(1)) expect(length).toBeCloseTo(0.3, 9);
});

test('when the looped block is deleted, the pass plays to its end and the run stops', async () => {
  const { heard, tickFor, playFrom, edit, engine, messages } = startSong(makeSong());
  await playFrom('a2', true);
  await tickFor(0.2);
  const song = makeSong();
  edit({
    ...song,
    stacks: song.stacks.slice(1),
    blocks: listSaid('b', [{ words: 'b', seconds: 9 }]),
  });
  await tickFor(0.15);
  expect(engine.status()).toBe('running');
  await tickFor(0.2);

  expect(engine.status()).toBe('stopped');
  expect(engine.loopedBlock()).toBeUndefined();
  expect(messages.at(-1)?.name).toBe('run.stopped');
  expect(heard.every(({ at }) => at < LOOK_AHEAD_SECONDS + 0.3)).toBe(true);
});

test('Stop ends a loop, and Play after it is heard from the start', async () => {
  const { heard, tickFor, playFrom, engine } = startSong(makeSong());
  await playFrom('a2', true);
  await tickFor(0.5);
  engine.stop();
  const heardBefore = heard.length;
  await tickFor(1);
  expect(heard).toHaveLength(heardBefore);

  await engine.play(1);
  await tickFor(2);
  expect(wordsOf(heard).slice(heardBefore, heardBefore + 2)).toEqual(['A1', 'b1']);
  expect(engine.status()).toBe('stopped');
});

test('a pause moves every later pass by the same time', async () => {
  const { heard, tickFor, clock, playFrom, engine } = startSong(makeSong());
  await playFrom('a2', true);
  await tickFor(0.5);
  engine.pause();
  clock.advance(7);
  engine.resume();
  await tickFor(1);

  const starts = heard.filter(({ words }) => words === 'A2').map(({ at }) => at);
  const last = starts.at(-1) ?? NaN;
  expect(last).toBeCloseTo(LOOK_AHEAD_SECONDS + 7 + (starts.length - 1) * 0.3, 9);
});

test('Step goes from the last block of a pass to the first of the next', async () => {
  const { heard, tickFor, playFrom, engine } = startSong(makeSong());
  await playFrom('a2', true);
  await tickFor(0.05);
  const heardBefore = heard.length;
  for (let step = 0; step < 24; step++) await engine.step(1);

  expect(engine.status()).toBe('paused');
  const stepped = wordsOf(heard).slice(heardBefore);
  expect(stepped.slice(0, 6)).toEqual(['b5', 'b6', 'A2', 'b4', 'b5', 'b6']);
});

test('Slow steps through the part again and again, but hurries through what is before it', async () => {
  const { heard, tickFor, playFrom, engine } = startSong(makeSong());
  engine.setSlow(0.1);
  await playFrom('a2', true);
  await tickFor(6);

  expect(wordsOf(heard).slice(0, 5)).toEqual(['A2', 'b4', 'b5', 'b6', 'A2']);
});

test('a tapped stack joins the part, even in the last moment of a pass', async () => {
  const song = makeSong();
  const tapped = { t: { name: 'test.say', slots: { words: 'tap' } } };
  const project = {
    ...song,
    stacks: [...song.stacks, { top: 't', x: 0, y: 0 }],
    blocks: { ...song.blocks, ...tapped },
  };
  const { heard, tickFor, playFrom, engine } = startSong(project);
  await playFrom('a2', true);
  for (let tick = 0; tick < 16; tick++) {
    await engine.clickStack('t', 1);
    await tickFor(TICK_SECONDS);
  }

  expect(heard.filter(({ words }) => words === 'tap')).toHaveLength(16);
});

test('a pause block before the part does not stop the run', async () => {
  const project = makeProject(
    {
      s: { name: 'test.start', inside: { do: 'p' } },
      p: { name: 'test.breakpoint', next: 'w' },
      w: { name: 'test.wait', slots: { seconds: 1 }, next: 'x' },
      x: { name: 'test.say', slots: { words: 'x' } },
    },
    ['s'],
  );
  const { heard, tickFor, playFrom, engine } = startSong(project);
  await playFrom('x');
  await tickFor(0.05);

  expect(engine.status()).toBe('running');
  expect(wordsOf(heard)).toEqual(['x']);
});

test('drawings from before the part show together at its start, in run-time order', async () => {
  const { tickFor, playFrom, engine, messages } = startSong(makeSong());
  const shown: string[] = [];
  await playFrom('a3');
  // Booked out of order, as two threads that each draw ahead do.
  engine.time.bookVisual(0.4, () => shown.push('second'));
  engine.time.bookVisual(0.2, () => shown.push('first'));
  engine.time.bookVisual(0.7, () => shown.push('third'));
  await tickFor(0.05);
  engine.showDueDrawings();
  expect(shown).toEqual([]);
  await tickFor(0.075);
  engine.showDueDrawings();
  expect(shown).toEqual(['first', 'second']);
  expect(saidWords(messages)).toContain('A1');
});

test('the end of a pass still shows on time, and the picture is put back only at the next start', async () => {
  const shown: string[] = [];
  const picture: EnginePlugin = {
    name: 'picture',
    contents: {
      run: {
        reset: (_api, run) => {
          if (run.isNextPass === true) engine.time.bookVisual(0, () => shown.push('put back'));
        },
      },
    },
  };
  const { tickFor, playFrom, engine } = startSong(makeSong(), [picture]);
  await playFrom('a2', true);
  await tickFor(0.05);
  engine.time.bookVisual(0.57, () => shown.push('last line'));
  engine.time.bookVisual(0.7, () => shown.push('after the part'));

  await tickFor(0.275);
  engine.showDueDrawings();
  expect(shown).toEqual([]);
  await tickFor(0.05);
  engine.showDueDrawings();
  expect(shown).toEqual(['last line']);
  await tickFor(0.05);
  engine.showDueDrawings();
  expect(shown).toEqual(['last line', 'put back']);
});

test('each pass puts out the glow of the threads of the last one', async () => {
  const { tickFor, playFrom, engine } = startSong(makeSong());
  await playFrom('a2', true);
  const glowing = new Map<number, BlockId>();
  for (let tick = 0; tick < 60; tick++) {
    await tickFor(TICK_SECONDS);
    for (const { thread, block } of engine.takeDueHighlights()) {
      if (block === undefined) glowing.delete(thread);
      else glowing.set(thread, block);
    }
    expect(glowing.size).toBeLessThanOrEqual(2);
  }
  expect([...glowing.values()].every((block) => /^(a2|b[456])/.test(block))).toBe(true);
});

test('a block Play never reaches plays nothing and says so', async () => {
  const song = makeSong();
  const blocks = {
    ...song.blocks,
    loose: { name: 'test.say', slots: { words: 'loose' } },
    key: { name: 'test.key', inside: { do: 'k1' } },
    k1: { name: 'test.say', slots: { words: 'key' } },
  };
  const stacks = [...song.stacks, { top: 'loose', x: 0, y: 0 }, { top: 'key', x: 0, y: 0 }];
  const { playFrom, engine, heard } = startSong({ ...song, stacks, blocks });

  expect(await playFrom('loose')).toBe('notReached');
  expect(await playFrom('k1', true)).toBe('notReached');
  expect(await playFrom('gone')).toBe('notReached');
  expect(engine.status()).toBe('stopped');
  expect(heard).toEqual([]);
});

test('a block that takes no time can be played from, but not looped', async () => {
  const { playFrom } = startSong(makeSong());

  expect(await playFrom('a2say', true)).toBe('takesNoTime');
  expect(await playFrom('a2say')).toBe('playing');
});

test('Stop ends the search for the end of a `forever` that never waits', async () => {
  const project = makeProject(
    {
      s: { name: 'test.start', inside: { do: 'w' } },
      w: { name: 'test.wait', slots: { seconds: 1 }, next: 'f' },
      f: { name: 'test.forever', inside: { do: 'x' } },
      x: { name: 'test.say', slots: { words: 'x' } },
    },
    ['s'],
  );
  const { playFrom, engine, clock } = startSong(project);
  let pageTime = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => (pageTime += 1));
  const answer = playFrom('f', true);
  await letItFind(clock, 10);
  engine.stop();

  expect(await answer).toBe('cancelled');
  expect(engine.status()).toBe('stopped');
});

test('a block that fails inside the part ends its pass there, and the loop goes on', async () => {
  const project = makeProject(
    {
      s: { name: 'test.start', inside: { do: 'r' } },
      r: { name: 'test.repeat', slots: { times: 1 }, inside: { do: 'x' } },
      x: { name: 'test.say', slots: { words: 'x' }, next: 'w' },
      w: { name: 'test.wait', slots: { seconds: 0.2 }, next: 'bad' },
      bad: { name: 'test.fail' },
    },
    ['s'],
  );
  const { playFrom, heard, tickFor } = startSong(project);
  expect(await playFrom('r', true)).toBe('playing');
  await tickFor(0.8);

  expect(heard.slice(0, 3).map(({ at }) => at)).toEqual([
    expect.closeTo(0.1, 9),
    expect.closeTo(0.3, 9),
    expect.closeTo(0.5, 9),
  ]);
});

test('the edits of every pass count together, so a loop that edits comes to its limit', async () => {
  const editor = definePlugin({
    blocks: [
      defineBlock({
        name: 'edit',
        palette: 'test',
        shape: 'command',
        run(ctx) {
          ctx.program.apply({ label: 'edit', source: 'user', changes: [], focus: [] });
        },
      }),
    ],
  });
  const project = makeProject(
    {
      s: { name: 'test.start', inside: { do: 'r' } },
      r: { name: 'test.repeat', slots: { times: 1 }, inside: { do: 'm' } },
      m: { name: 'test.repeat', slots: { times: 2000 }, inside: { do: 'e' }, next: 'w' },
      w: { name: 'test.wait', slots: { seconds: 0.1 } },
      e: { name: 'editor.edit' },
    },
    ['s'],
  );
  const { playFrom, messages, tickFor } = startSong(project, [
    { name: 'editor', contents: editor },
  ]);
  expect(await playFrom('r', true)).toBe('playing');
  await tickFor(0.6);

  const failed = messages.filter(({ name }) => name === 'run.blockFailed');
  expect(failed[0]?.data).toMatchObject({ block: 'e', code: 'tooManyEdits' });
});

test('Play pressed while the block is still being found wins', async () => {
  const { playFrom, engine, heard, tickFor } = startSong(makeSong());
  const answer = playFrom('a3');
  await engine.play(1);
  await tickFor(0.1);

  expect(await answer).toBe('cancelled');
  expect(wordsOf(heard)[0]).toBe('A1');
  expect(engine.status()).toBe('running');
});
