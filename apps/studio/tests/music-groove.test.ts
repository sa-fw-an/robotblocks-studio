import type { PlainObject, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readMidi } from '../../../plugins/export-midi/tests/read-midi';
import type { Groove, MusicGrooveService } from '../../../plugins/music/services';
import type { NoteBooking } from '../../../plugins/sound/services';
import { exportWith, startExportBase } from './export-base';
import { musicMessages, runMusicText } from './music-base';
import { block, noteOf, printOf, projectText, times } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { printedTexts } from './music-rhythm-timing';
import {
  makeTestPlugin,
  blockNamed,
  openProject,
  playFrom,
  quietSoundService,
  readTestFile,
  startTestBase,
} from './test-base';

const SWUNG: Groove = { swing: 100, humanTouch: 0 };
const TOUCHED: Groove = { swing: 0, humanTouch: 100 };
const BOTH: Groove = { swing: 100, humanTouch: 100 };
// A quarter note at the default tempo, 90.
const BEAT = 2 / 3;
const LATEST = 0.02;
const STEPS_PER_BEAT = 40;

function withGroove(text: string, { swing, humanTouch }: Groove): string {
  // Cast: the text is a project file, made by projectText or from `projects/`.
  const project = JSON.parse(text) as Project;
  const music: PlainObject = { ...project.settings.music, swing, 'human-touch': humanTouch };
  return JSON.stringify({ ...project, settings: { ...project.settings, music } });
}

async function play(stacks: TestBlock[][], groove: Groove) {
  const result = await runMusicText(withGroove(projectText(stacks), groove));
  expect(result.errors).toEqual([]);
  return result;
}

async function notesOf(stack: TestBlock[], groove: Groove): Promise<NoteBooking[]> {
  return (await play([stack], groove)).bookings.notes;
}

// Where each note starts, in beats.
function startsOf(notes: readonly { at: number }[]): number[] {
  return notes.map(({ at }) => at / BEAT);
}

function expectNear(found: readonly number[], expected: readonly number[]): void {
  expect(found).toHaveLength(expected.length);
  for (const [index, value] of expected.entries()) expect(found[index]).toBeCloseTo(value, 9);
}

function expectNoGaps(notes: readonly NoteBooking[]): void {
  const ends = notes.slice(0, -1).map(({ at, length }) => at + length);
  expectNear(
    ends,
    notes.slice(1).map(({ at }) => at),
  );
}

test.each([
  { swing: 0, offBeat: 1 / 2 },
  { swing: 50, offBeat: 7 / 12 },
  { swing: 100, offBeat: 2 / 3 },
])(
  'at swing $swing an off-beat eighth starts $offBeat into its beat',
  async ({ swing, offBeat }) => {
    const notes = await notesOf(times(6, noteOf('1/8')), { swing, humanTouch: 0 });

    expectNear(startsOf(notes), [0, offBeat, 1, 1 + offBeat, 2, 2 + offBeat]);
    expectNoGaps(notes);
  },
);

test('stacks of other note lengths and drums swing to the same places', async () => {
  const eighths = times(8, noteOf('1/8'));
  const mixed = [noteOf('3/8'), noteOf('1/16'), noteOf('1/16'), noteOf('1/2')];
  const { bookings } = await play([eighths, mixed, [noteOf('1/1')]], SWUNG);
  const ofThread = (thread: number) =>
    bookings.notes.filter(({ channel }) => channel.startsWith(`${String(thread)}/`));

  expectNear(startsOf(ofThread(1)), [0, 2 / 3, 1, 5 / 3, 2, 8 / 3, 3, 11 / 3]);
  expectNear(startsOf(ofThread(2)), [0, 5 / 3, 11 / 6, 2]);
  expectNear(startsOf(ofThread(3)), [0]);
});

test('triplets stay even, also inside a swung half beat', async () => {
  const triplet = times(3, noteOf('1/12'));
  const quick = times(3, noteOf('1/24'));
  const notes = await notesOf([...triplet, ...quick, noteOf('1/8')], SWUNG);

  expectNear(startsOf(notes), [0, 1 / 3, 2 / 3, 1, 1 + 2 / 9, 1 + 4 / 9, 1 + 2 / 3]);
  expectNoGaps(notes);
});

test('the notes inside a swing block play as they do without the Groove', async () => {
  const swing = { amount: '1/32', value: '1/8' };
  const stack = [block('music.swing', swing, times(4, noteOf('1/8')))];

  expect(await notesOf(stack, SWUNG)).toEqual(await notesOf(stack, { swing: 0, humanTouch: 0 }));
});

test('6/8 keeps its eighths and swings its sixteenths', async () => {
  const meter = block('music.set-meter', { beats: 6, value: '1/8' });
  const notes = await notesOf(
    [meter, ...times(3, noteOf('1/8')), ...times(3, noteOf('1/16'))],
    SWUNG,
  );

  expectNear(startsOf(notes), [0, 1 / 2, 1, 3 / 2, 3 / 2 + 1 / 3, 2]);
});

test('beats count from the end of a pickup', async () => {
  const pickup = block('music.pickup', { length: '1/8' });
  const notes = await notesOf([pickup, ...times(4, noteOf('1/8'))], SWUNG);

  expectNear(startsOf(notes), [1 / 6, 1 / 2, 1 / 2 + 2 / 3, 3 / 2]);
});

test('after a tempo change the swing is a part of the new beat', async () => {
  const faster = block('music.set-tempo', { bpm: 180, 'beat-value': '1/4' });
  const notes = await notesOf([noteOf('1/4'), faster, ...times(3, noteOf('1/8'))], SWUNG);

  expectNear(startsOf(notes), [0, 1, 1 + 1 / 3, 3 / 2]);
});

test('a tie, a held pitch, a staccato, a slur, a neighbour and an arpeggio keep their shape', async () => {
  const chord = (...names: string[]) =>
    block(
      'music.note',
      { value: '1/8' },
      names.map((name) => block('music.pitch', { pitch: { name, octave: 4 } })),
    );
  const lengthsOf = async (stack: TestBlock[]) =>
    (await notesOf(stack, SWUNG)).map(({ length }) => length / BEAT);

  expectNear(await lengthsOf([noteOf('1/8'), block('music.tie', {}, times(2, noteOf('1/8')))]), [
    2 / 3,
    1 / 3 + 2 / 3,
  ]);
  expectNear(await lengthsOf([block('music.tie', {}, [chord('sol', 'mi'), chord('sol')])]), [
    1,
    2 / 3,
  ]);
  const pair = times(2, noteOf('1/8'));
  expectNear(await lengthsOf([block('music.staccato', { length: '1/32' }, pair)]), [1 / 8, 1 / 8]);
  expectNear(await lengthsOf([block('music.slur', { length: '1/16' }, pair)]), [11 / 12, 7 / 12]);
  const neighbour = block('music.neighbour', { steps: 1, value: '1/32' }, pair);
  expectNear(await lengthsOf([neighbour]), [1 / 6, 1 / 6, 1 / 3, 1 / 12, 1 / 12, 1 / 6]);
  const arpeggio = await notesOf(
    [block('music.arpeggio', { chord: 'major' }, [noteOf('1/8')])],
    SWUNG,
  );
  expectNear(startsOf(arpeggio), [0, 2 / 3, 1].slice(0, arpeggio.length));
  expectNoGaps(arpeggio);
});

test('a note in seconds after an off-beat waits for it to end', async () => {
  const seconds = block('music.note-seconds', { seconds: 0.5 }, [
    block('music.pitch', { pitch: { name: 'la', octave: 4 } }),
  ]);
  const notes = await notesOf([noteOf('1/8'), seconds, noteOf('1/8')], SWUNG);

  expectNoGaps(notes);
  expect(notes[1]?.length).toBeCloseTo(0.5);
});

test('the human touch is never early, at most 0.02 seconds late, and moves a chord as one', async () => {
  const chord = block('music.note', { value: '1/4' }, [
    block('music.pitch', { pitch: { name: 'do', octave: 4 } }),
    block('music.pitch', { pitch: { name: 'mi', octave: 4 } }),
  ]);
  const notes = await notesOf(times(64, chord), TOUCHED);
  const lates = notes.map(({ at }, index) => at - Math.floor(index / 2) * BEAT);
  const volumes = notes.map(({ volume }) => volume);

  expect(Math.min(...lates)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...lates)).toBeLessThanOrEqual(LATEST + 1e-9);
  expect(Math.max(...lates)).toBeGreaterThan(LATEST * 0.8);
  expect(Math.min(...volumes)).toBeGreaterThanOrEqual(40);
  expect(Math.min(...volumes)).toBeLessThan(43);
  expect(Math.max(...volumes)).toBeGreaterThan(57);
  expect(Math.max(...volumes)).toBeLessThanOrEqual(60);
  for (const [index, note] of notes.entries()) {
    if (index % 2 === 0)
      expect(notes[index + 1]).toMatchObject({ at: note.at, volume: note.volume });
  }
});

test('the human touch keeps the order of very quick notes, and gives each stack its own', async () => {
  const fast = block('music.set-tempo', { bpm: 1000, 'beat-value': '1/4' });
  const { bookings } = await play(
    times(2, block('logic.repeat', { times: 100 }, [noteOf('1/64')])).map((made) => [fast, made]),
    TOUCHED,
  );
  const [first = [], second = []] = [1, 2].map((thread) =>
    bookings.notes.filter(({ channel }) => channel.startsWith(`${String(thread)}/`)),
  );

  expect(first).toHaveLength(100);
  expect(startsOf(first)).toEqual(startsOf(first).toSorted((left, right) => left - right));
  expect(startsOf(first)).not.toEqual(startsOf(second));
});

test('a groove plays the same twice and leaves what the random blocks give alone', async () => {
  const dice = [...times(4, noteOf('1/8')), printOf('logic.random'), printOf('logic.random')];

  const [first, again, plain] = [
    await play([dice], BOTH),
    await play([dice], BOTH),
    await play([dice], { swing: 0, humanTouch: 0 }),
  ];

  expect(again.bookings).toEqual(first.bookings);
  expect(first.bookings).not.toEqual(plain.bookings);
  expect(printedTexts(first.messages)).toEqual(printedTexts(plain.messages));
});

const GROOVE_FIELDS = ['heardStart', 'heardLength', 'writtenVolume'];

function withoutGrooveFields(messages: Awaited<ReturnType<typeof runMusicText>>['messages']) {
  return musicMessages(messages).map(({ name, data }) => ({
    name,
    // Cast: every message music sends holds an object.
    data: Object.fromEntries(
      Object.entries(data as PlainObject).filter(([field]) => !GROOVE_FIELDS.includes(field)),
    ),
  }));
}

test.each([
  'music-tempo-changes.json',
  'music-triplets.json',
  'music-round.json',
  'six-eight.json',
  'pickup.json',
  'slurs-and-dynamics.json',
  'tie-one-pitch.json',
])(
  '%s with a groove tells the same music, and sounds no note early or without a length',
  async (file) => {
    const text = readTestFile(`projects/${file}`);
    const plain = await runMusicText(text);

    const grooved = await runMusicText(withGroove(text, BOTH));

    expect(withoutGrooveFields(grooved.messages)).toEqual(withoutGrooveFields(plain.messages));
    expect(grooved.bookings.notes).toHaveLength(plain.bookings.notes.length);
    for (const [index, note] of grooved.bookings.notes.entries()) {
      expect(note.at).toBeGreaterThanOrEqual(plain.bookings.notes[index]?.at ?? Infinity);
      expect(note.length).toBeGreaterThan(0);
    }
  },
);

test('a groove the project saved out of range or as words plays as written', async () => {
  const text = projectText([times(4, noteOf('1/8'))]);
  const plain = await runMusicText(text);
  const broken = withGroove(text, { swing: 500, humanTouch: -3 });

  expect((await runMusicText(broken)).bookings).toEqual(plain.bookings);
});

// The real music plugin live, on a sound that keeps each note.
async function startGroove(text: string) {
  const booked: NoteBooking[] = [];
  const sound = makeTestPlugin('sound', [], {
    start(api) {
      const play = (note: NoteBooking) => booked.push(note);
      api.services.provide('sound', { ...quietSoundService, play });
      api.services.provide('sound.mix', { moveThreads: () => undefined });
    },
  });
  const base = await startTestBase(['logic', 'music'], [sound]);
  openProject(base, text);
  const groove = base.kernel.apiFor('music').services.get<MusicGrooveService>('music.groove');
  // In steps as short as the page's timer, as a long jump makes the engine late.
  const playBeats = (beats: number) => {
    for (let step = 0; step < beats * STEPS_PER_BEAT; step++) {
      base.clock.advance(BEAT / STEPS_PER_BEAT);
    }
  };
  return { base, groove, booked, playBeats };
}

test('a drag is heard from the next notes on without a save, and giving it up ends it', async () => {
  const { base, groove, booked, playBeats } = await startGroove(
    projectText([times(8, noteOf('1/8'))]),
  );
  const saved = base.program.save();
  await base.engine.play(1);
  playBeats(1);
  groove.drag(SWUNG);
  playBeats(2);
  groove.cancelDrag();
  playBeats(2);

  expectNear(startsOf(booked), [0, 1 / 2, 1, 5 / 3, 2, 8 / 3, 3, 7 / 2]);
  expect(base.program.save()).toBe(saved);
});

test('a slider held through the end of a loop pass is still heard in the next', async () => {
  const { base, groove, booked, playBeats } = await startGroove(
    projectText([[block('logic.repeat', { times: 4 }, [noteOf('1/8')])]]),
  );
  await playFrom(base, blockNamed(base, 'logic.repeat'), true);
  // Looking for the part's times books its notes too.
  booked.length = 0;
  groove.drag(SWUNG);
  playBeats(4);

  expectNear(startsOf(booked).slice(4, 8), [0, 2 / 3, 1, 5 / 3]);
});

test('saving both sliders is one undo step, and saving what is saved is none', async () => {
  const { base, groove } = await startGroove(projectText([[noteOf('1/8')]]));
  const saved = base.program.save();

  groove.save(BOTH);
  expect(groove.read()).toEqual(BOTH);
  groove.save(BOTH);
  base.program.undo();

  expect(groove.read()).toEqual({ swing: 0, humanTouch: 0 });
  expect(base.program.save()).toBe(saved);
});

test('an export in the middle of a drag plays the saved groove, and the drag stays with the run that plays', async () => {
  const { base, groove, booked, playBeats } = await startGroove(
    projectText([times(8, noteOf('1/8'))]),
  );
  await base.engine.play(1);
  playBeats(0.1);
  groove.drag(SWUNG);
  booked.length = 0;

  await base.kernel.apiFor('music').engine.renderHeadless(base.program.read(), { seed: 1 });
  expectNear(startsOf(booked), [0, 1 / 2, 1, 3 / 2, 2, 5 / 2, 3, 7 / 2]);
  booked.length = 0;
  groove.drag({ swing: 50, humanTouch: 0 });
  playBeats(1.2);

  expectNear(startsOf(booked), [7 / 12, 1]);
});

async function exportText(text: string, exporter: string): Promise<Uint8Array> {
  const { base } = await startExportBase('export-song.json', ['export-musicxml']);
  openProject(base, text);
  return (await exportWith(base, exporter)).bytes;
}

test('sheet music stays as written, dynamics too', async () => {
  const text = readTestFile('projects/slurs-and-dynamics.json');

  const grooved = await exportText(withGroove(text, BOTH), 'export-musicxml.musicxml');

  expect(new TextDecoder().decode(grooved)).toContain('<dynamics>');
  expect(grooved).toEqual(await exportText(text, 'export-musicxml.musicxml'));
});

test('a MIDI file swings as the song does', async () => {
  const text = withGroove(projectText([times(4, noteOf('1/8'))]), SWUNG);

  const { tracks } = readMidi(await exportText(text, 'export-midi.midi'));

  const starts = (tracks[1] ?? []).filter(({ bytes }) => ((bytes[0] ?? 0) & 0xf0) === 0x90);
  expect(starts.map(({ tick }) => tick)).toEqual([0, 320, 480, 800]);
});
