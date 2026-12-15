import type { BlockCtx } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import arpeggio from '../blocks/arpeggio';
import defineMode from '../blocks/define-mode';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import { makeMusicService } from '../music-service';
import { makeNoteHearers } from '../note-hearers';
import { makeFakeApi } from './fake-api';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';

type Heard = { thread: number; start: number };

/** A `music.notes` service and what it heard: the thread and the start of each note. */
function startHearing() {
  const hearers = makeNoteHearers();
  const heard: Heard[] = [];
  hearers.listen((ctx: BlockCtx, start) => heard.push({ thread: ctx.thread.id, start }));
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
  hearers.listenToTimes((_ctx, start, end) => times.push([start, end]));
  const world = makeFakeWorld({ services: { 'music.notes': hearers } });
  world.now = 1;

  runBlock(note, world, { value: '1/4' });

  expect(times).toEqual([[1, 1 + 2 / 3]]);
});

test('a thread is building a note only while the blocks inside a note run', () => {
  const hearers = makeNoteHearers();
  const building: boolean[] = [];
  function* noticeBuilding(ctx: BlockCtx) {
    building.push(hearers.isBuilding(ctx));
    return yield* mouthOf()(ctx);
  }
  const world = makeFakeWorld({
    mouths: [noticeBuilding],
    services: { 'music.notes': hearers },
  });

  runBlock(note, world, { value: '1/4' });

  expect([...building, hearers.isBuilding(world.ctx)]).toEqual([true, false]);
});

test('a thread inside define-mode is not building a note, since define-mode plays none', () => {
  const hearers = makeNoteHearers();
  const building: boolean[] = [];
  function* noticeBuilding(ctx: BlockCtx) {
    building.push(hearers.isBuilding(ctx));
    return yield* mouthOf()(ctx);
  }
  const world = makeFakeWorld({
    mouths: [noticeBuilding],
    services: { 'music.notes': hearers },
  });

  runBlock(defineMode, world, { name: 'mine' });

  expect(building).toEqual([false]);
});

test('a thread inside map-pitch-to-drum is not building a note, since the mapping plays none', () => {
  const hearers = makeNoteHearers();
  const building: boolean[] = [];
  function* noticeBuilding(ctx: BlockCtx) {
    building.push(hearers.isBuilding(ctx));
    return yield* mouthOf()(ctx);
  }
  const world = makeFakeWorld({ mouths: [noticeBuilding] });
  const music = makeMusicService(makeFakeApi({ sound: world.sound, hearers }).api);

  const run = music.mapPitchesToDrum(world.ctx, 'drums.kick');
  while (run.next().done !== true);

  expect(building).toEqual([false]);
});

test('a note tells its note hearers before its times hearers, so a turtle shows it plays where the note starts', () => {
  const hearers = makeNoteHearers();
  const told: string[] = [];
  hearers.listen(() => told.push('played'));
  hearers.listenToTimes(() => told.push('times'));
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: 'C4' }])],
    services: { 'music.notes': hearers },
  });

  runBlock(note, world, { value: '1/4' });

  expect(told).toEqual(['played', 'times']);
});

test('an arpeggio tells its times once, from its first part to its last, so the moves inside share the whole note', () => {
  const hearers = makeNoteHearers();
  const times: number[][] = [];
  hearers.listenToTimes((_ctx, start, end) => times.push([start, end]));
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: 'C4' }])],
    services: { 'music.notes': hearers },
  });

  runBlock(arpeggio, world, { chord: 'major' });

  expect(times).toHaveLength(1);
  expect(times[0]?.[0]).toBe(0);
  expect(times[0]?.[1]).toBeCloseTo(2);
});
