import { expect, test } from 'vitest';
import { runMusicText } from './music-base';

// Blocks that read or walk the scale from earlier notes read them as written, so a transpose
// around them moves each pitch once, as it moves every pitch block's.

function projectText(blocks: Record<string, unknown>): string {
  return JSON.stringify({
    format: 1,
    id: 'p_written',
    title: 'Written pitch',
    created: '2026-11-04T00:00:00Z',
    modified: '2026-11-04T00:00:00Z',
    app: '0.8.0',
    plugins: [
      { name: 'logic', version: 1 },
      { name: 'music', version: 2 },
    ],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [{ top: 'start', x: 20, y: 20 }],
    blocks,
  });
}

// A start holding a transpose by this many semitones, around the blocks from `first`.
function inTranspose(semitones: number, blocks: Record<string, unknown>) {
  return {
    start: { name: 'logic.start', inside: { do: 'transpose' } },
    transpose: { name: 'music.transpose', slots: { semitones }, inside: { do: 'n1' } },
    ...blocks,
  };
}

function note(pitchBlock: string, next?: string) {
  return { name: 'music.note', slots: { value: '1/4' }, inside: { do: pitchBlock }, next };
}

function named(name: string) {
  return { name: 'music.pitch', slots: { pitch: { name, octave: 4 } } };
}

async function play(blocks: Record<string, unknown>) {
  const run = await runMusicText(projectText(blocks));
  const notes = run.messages
    .filter((message) => message.name === 'music.notePlayed')
    .map((message) => (message.data as { pitches: string[] }).pitches.join('+'));
  const printed = run.messages
    .filter((message) => message.name === 'logic.printed')
    .map((message) => (message.data as { text: string }).text);
  return { notes, printed };
}

test('a note repeated with current pitch inside a transpose stays on the same pitch', async () => {
  const heard = await play(
    inTranspose(-2, {
      n1: note('p1', 'n2'),
      p1: named('sol'),
      n2: note('p2', 'n3'),
      p2: { name: 'music.pitch', slots: { pitch: { block: 'c1' } } },
      c1: { name: 'music.current-pitch' },
      n3: note('p3'),
      p3: { name: 'music.pitch', slots: { pitch: { block: 'c2' } } },
      c2: { name: 'music.current-pitch' },
    }),
  );

  expect(heard.notes).toEqual(['fa 4', 'fa 4', 'fa 4']);
});

test('consonant step up inside a transpose measures from the written note: mi to fa is 1', async () => {
  const heard = await play(
    inTranspose(-2, {
      n1: note('p1', 'print'),
      p1: named('mi'),
      print: { name: 'logic.print', slots: { value: { block: 'step' } } },
      step: { name: 'music.consonant-step-up' },
    }),
  );

  expect(heard.printed).toEqual(['1']);
});

test('scalar delta pitch inside a transpose counts written scale steps: mi to sol is 2', async () => {
  const heard = await play(
    inTranspose(-1, {
      n1: note('p1', 'n2'),
      p1: named('mi'),
      n2: note('p2', 'print'),
      p2: named('sol'),
      print: { name: 'logic.print', slots: { value: { block: 'delta' } } },
      delta: { name: 'music.scalar-delta-pitch' },
    }),
  );

  expect(heard.printed).toEqual(['2']);
});

test('delta pitch after a hertz note inside a transpose measures the heard pitch: 2', async () => {
  const heard = await play({
    start: { name: 'logic.start', inside: { do: 'n1' } },
    n1: note('p1', 'transpose'),
    p1: named('la'),
    transpose: {
      name: 'music.transpose',
      slots: { semitones: 2 },
      inside: { do: 'n2' },
      next: 'print',
    },
    n2: note('hz'),
    hz: { name: 'music.hertz', slots: { hz: 440 } },
    print: { name: 'logic.print', slots: { value: { block: 'delta' } } },
    delta: { name: 'music.delta-pitch' },
  });

  expect(heard.printed).toEqual(['2']);
});

type Shifts = { noteShift?: number | null; pitchShifts?: (number | null)[] };

async function playShifts(blocks: Record<string, unknown>): Promise<Shifts[]> {
  const run = await runMusicText(projectText(blocks));
  return run.messages
    .filter((message) => message.name === 'music.notePlayed')
    .map((message) => message.data as Shifts)
    .map(({ noteShift, pitchShifts }) => ({ noteShift, pitchShifts }));
}

test('a note says the shift at its block and at each pitch block: a sharp inside adds 1', async () => {
  const shifts = await playShifts(
    inTranspose(2, {
      n1: note('sharp', 'n2'),
      sharp: { name: 'music.sharp', inside: { do: 'p1' } },
      p1: named('mi'),
      n2: note('p2'),
      p2: named('mi'),
    }),
  );

  expect(shifts).toEqual([
    { noteShift: 2, pitchShifts: [3] },
    { noteShift: 2, pitchShifts: [2] },
  ]);
});

test('a note inside an invert has no even shift, and a note with nothing around it sends none', async () => {
  const shifts = await playShifts({
    start: { name: 'logic.start', inside: { do: 'invert' } },
    invert: {
      name: 'music.invert',
      slots: { pitch: { name: 'sol', octave: 4 }, style: 'even' },
      inside: { do: 'n1' },
      next: 'n2',
    },
    n1: note('p1'),
    p1: named('mi'),
    n2: note('p2'),
    p2: named('mi'),
  });

  expect(shifts).toEqual([
    { noteShift: null, pitchShifts: [null] },
    { noteShift: undefined, pitchShifts: undefined },
  ]);
});
