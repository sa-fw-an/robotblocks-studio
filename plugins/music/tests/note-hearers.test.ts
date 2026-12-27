import type { BlockCtx } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import arpeggio from '../blocks/arpeggio';
import defineMode from '../blocks/define-mode';
import note from '../blocks/note';
import tie from '../blocks/tie';
import tuplet from '../blocks/tuplet';
import pitch from '../blocks/pitch';
import { makeMusicService } from '../music-service';
import { makeNoteHearers } from '../note-hearers';
import type { MoveTiming, MusicNotesService, NoteTimesHearer } from '../services';
import { makeFakeApi } from './fake-api';
import { makeFakeWorld, mouthOf, runBlock, runInside } from './fake-world';

type Heard = { thread: number; start: number };

// Writes down the start and end of each note told.
function timesInto(times: number[][]): NoteTimesHearer {
  return {
    noteBuilt: () => undefined,
    noteTimed: (_ctx, _note, start, end) => times.push([start, end]),
  };
}

/** A `music.notes` service and what it heard: the thread and the start of each note. */
function startHearing() {
  const hearers = makeNoteHearers();
  const heard: Heard[] = [];
  hearers.listen((ctx: BlockCtx, { start }) => heard.push({ thread: ctx.thread.id, start }));
  return { hearers, heard };
}

test('a played note tells each note hearer its thread and start', () => {
  const { hearers, heard } = startHearing();
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: 'C4' }])],
    services: { 'music.notes': hearers },
  });
  world.now = 2;

  runBlock(note, world, { value: '1/4' });

  expect(heard).toEqual([{ thread: 1, start: 2 }]);
});

test('a drum hit on its own tells the note hearers too', () => {
  const { hearers, heard } = startHearing();
  const world = makeFakeWorld();
  const music = makeMusicService(makeFakeApi({ sound: world.sound, hearers }).api);

  const run = music.playDrum(world.ctx, 'drums.kick');
  while (run.next().done !== true);

  expect(heard).toEqual([{ thread: 1, start: 0 }]);
});

test('a note with no pitch and no drum tells no note hearer', () => {
  const { hearers, heard } = startHearing();
  const world = makeFakeWorld({ services: { 'music.notes': hearers } });

  runBlock(note, world, { value: '1/4' });

  expect(heard).toEqual([]);
});

test('a hearer that stopped listening hears nothing more', () => {
  const { hearers, heard } = startHearing();
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: 'C4' }])],
    services: { 'music.notes': hearers },
  });
  const stop = hearers.listen(() => heard.push({ thread: 0, start: 0 }));
  stop();

  runBlock(note, world, { value: '1/4' });

  expect(heard).toEqual([{ thread: 1, start: 0 }]);
});

test('a note, even with no pitch, tells its times hearers its start and end once it is planned', () => {
  const hearers = makeNoteHearers();
  const times: number[][] = [];
  hearers.listenToTimes(timesInto(times));
  const world = makeFakeWorld({ services: { 'music.notes': hearers } });
  world.now = 1;

  runBlock(note, world, { value: '1/4' });

  expect(times).toEqual([[1, 1 + 2 / 3]]);
});

test('a move waits for the note only while the blocks inside a note run', () => {
  const hearers = makeNoteHearers();
  const timings: MoveTiming[] = [];
  function* noticeTiming(ctx: BlockCtx) {
    timings.push(hearers.moveTiming(ctx));
    return yield* mouthOf()(ctx);
  }
  const world = makeFakeWorld({
    mouths: [noticeTiming],
    services: { 'music.notes': hearers },
  });

  runBlock(note, world, { value: '1/4' });

  expect([...timings, hearers.moveTiming(world.ctx)]).toEqual(['in-note', 'at-once']);
});

test('a move inside define-mode happens at once, since define-mode plays no note', () => {
  const hearers = makeNoteHearers();
  const timings: MoveTiming[] = [];
  function* noticeTiming(ctx: BlockCtx) {
    timings.push(hearers.moveTiming(ctx));
    return yield* mouthOf()(ctx);
  }
  const world = makeFakeWorld({
    mouths: [noticeTiming],
    services: { 'music.notes': hearers },
  });

  runBlock(defineMode, world, { name: 'mine' });

  expect(timings).toEqual(['at-once']);
});

test('a move inside map-pitch-to-drum happens at once, since the mapping plays no note', () => {
  const hearers = makeNoteHearers();
  const timings: MoveTiming[] = [];
  function* noticeTiming(ctx: BlockCtx) {
    timings.push(hearers.moveTiming(ctx));
    return yield* mouthOf()(ctx);
  }
  const world = makeFakeWorld({ mouths: [noticeTiming] });
  const music = makeMusicService(makeFakeApi({ sound: world.sound, hearers }).api);

  const run = music.mapPitchesToDrum(world.ctx, 'drums.kick');
  while (run.next().done !== true);

  expect(timings).toEqual(['at-once']);
});

test('a note tells its note hearers before its times hearers, so a turtle shows it plays where the note starts', () => {
  const hearers = makeNoteHearers();
  const told: string[] = [];
  hearers.listen(() => told.push('played'));
  hearers.listenToTimes({
    noteBuilt: () => told.push('built'),
    noteTimed: () => told.push('times'),
  });
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: 'C4' }])],
    services: { 'music.notes': hearers },
  });

  runBlock(note, world, { value: '1/4' });

  expect(told).toEqual(['built', 'played', 'times']);
});

test('an arpeggio tells its times once, from its first part to its last, so the moves inside share the whole note', () => {
  const hearers = makeNoteHearers();
  const times: number[][] = [];
  hearers.listenToTimes(timesInto(times));
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: 'C4' }])],
    services: { 'music.notes': hearers },
  });

  runBlock(arpeggio, world, { chord: 'major' });

  expect(times).toHaveLength(1);
  expect(times[0]?.[0]).toBe(0);
  expect(times[0]?.[1]).toBeCloseTo(2);
});

// Two 1/4 notes of the same pitch, for the mouth of a tie or tuplet.
function twoNotes(timings: MoveTiming[], hearers: MusicNotesService) {
  return function* (ctx: BlockCtx) {
    yield* runInside(note, ctx, { value: '1/4' });
    timings.push(hearers.moveTiming(ctx));
    yield* runInside(note, ctx, { value: '1/4' });
    return undefined;
  };
}

test('notes a tie joins into one still tell their own times, and then the end of the tie', () => {
  const hearers = makeNoteHearers();
  const times: number[][] = [];
  const timings: MoveTiming[] = [];
  hearers.listenToTimes(timesInto(times));
  const playPitch = mouthOf([pitch, { pitch: 'C4' }]);
  const world = makeFakeWorld({
    mouths: [twoNotes(timings, hearers), playPitch, playPitch],
    services: { 'music.notes': hearers },
    settings: { tempo: 60 },
  });

  runBlock(tie, world);

  expect(times).toEqual([
    [0, 1],
    [1, 2],
    [2, 2],
  ]);
  expect(timings).toEqual(['between-notes']);
});

test('notes in a tuplet tell the times they are fitted to', () => {
  const hearers = makeNoteHearers();
  const times: number[][] = [];
  hearers.listenToTimes(timesInto(times));
  const world = makeFakeWorld({
    mouths: [twoNotes([], hearers)],
    services: { 'music.notes': hearers },
    settings: { tempo: 60 },
  });

  runBlock(tuplet, world, { value: '1/4' });

  expect(times).toEqual([
    [0, 0.5],
    [0.5, 1],
    [1, 1],
  ]);
});
