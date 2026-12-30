import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { secondsAt, secondsFor, stretchAt } from '../beat-time';
import musicMemory from '../memory';
import { settingsOf } from '../player';
import { meterOf, quarterNotesPerMinute, tempoAt, tuningOf } from '../thread-state';
import { makeFakeWorld } from './fake-world';

const QUARTER = makeFraction(1, 4);

test('a 1/4 note at 90 beats per minute lasts 2/3 of a second', () => {
  expect(secondsFor(QUARTER, 90)).toBe(2 / 3);
});

test('seconds are worked out fresh from the stretch start, so 900 quarter notes at 90 end at exactly 600 s', () => {
  const stretch = { seconds: 0, wholeNotes: makeFraction(0, 1), bpm: 90 };

  expect(secondsAt(stretch, makeFraction(900, 4))).toBe(600);
});

test('a thread started mid-song starts its first stretch at its own time', () => {
  const world = makeFakeWorld();
  const thread = world.ctx.memory(musicMemory);

  const stretch = stretchAt(thread, 2.5, 90);

  expect(stretch).toEqual({ seconds: 2.5, wholeNotes: makeFraction(0, 1), bpm: 90 });
});

test('the same stretch carries on while the tempo stays and the thread keeps time', () => {
  const world = makeFakeWorld();
  const thread = world.ctx.memory(musicMemory);
  const first = stretchAt(thread, 0, 90);
  thread.wholeNotesPlayed = makeFraction(3, 1);

  expect(stretchAt(thread, secondsAt(first, thread.wholeNotesPlayed), 90)).toBe(first);
});

test('a tempo change starts a new stretch where the thread is', () => {
  const world = makeFakeWorld();
  const thread = world.ctx.memory(musicMemory);
  stretchAt(thread, 0, 90);
  thread.wholeNotesPlayed = makeFraction(1, 1);

  expect(stretchAt(thread, 8 / 3, 120)).toEqual({
    seconds: 8 / 3,
    wholeNotes: makeFraction(1, 1),
    bpm: 120,
  });
});

test('a wait in seconds between notes starts a new stretch at the thread time', () => {
  const world = makeFakeWorld();
  const thread = world.ctx.memory(musicMemory);
  stretchAt(thread, 0, 90);
  thread.wholeNotesPlayed = QUARTER;

  expect(stretchAt(thread, 5, 90).seconds).toBe(5);
});

test('Tempo 0, negative or 5000: clamped to 30–1000', () => {
  expect(quarterNotesPerMinute(0, QUARTER)).toBe(30);
  expect(quarterNotesPerMinute(-20, QUARTER)).toBe(30);
  expect(quarterNotesPerMinute(5000, QUARTER)).toBe(1000);
});

test('a slow tempo with a small beat plays as slowly as asked', () => {
  expect(quarterNotesPerMinute(40, makeFraction(1, 8))).toBe(20);
  expect(quarterNotesPerMinute(30, makeFraction(1, 16))).toBe(7.5);
});

test('no tempo is too slow for a MIDI file', () => {
  expect(quarterNotesPerMinute(30, makeFraction(1, 64))).toBe(3.75);
});

test('a tempo with a beat value of 1/8 counts quarter notes at half the speed', () => {
  expect(quarterNotesPerMinute(120, makeFraction(1, 8))).toBe(60);
});

test('a thread follows its own tempo, else the master tempo at that time, else the setting', () => {
  const world = makeFakeWorld({ settings: { tempo: 100 } });
  const thread = world.ctx.memory(musicMemory);
  const settings = settingsOf(world.ctx);
  expect(tempoAt(world.ctx, settings, thread, 0)).toBe(100);

  world.ctx.sharedMemory(musicMemory).masterTempo.push({ at: 1, bpm: 120, source: null });
  expect(tempoAt(world.ctx, settings, thread, 0.5)).toBe(100);
  expect(tempoAt(world.ctx, settings, thread, 1)).toBe(120);

  thread.tempo = 60;
  expect(tempoAt(world.ctx, settings, thread, 1)).toBe(60);
});

test('Beat hooks with no meter set: default 4/4', () => {
  const world = makeFakeWorld();
  const thread = world.ctx.memory(musicMemory);

  expect(meterOf(settingsOf(world.ctx), thread)).toEqual({
    beatsPerBar: 4,
    beatValue: QUARTER,
  });
});

test('the key and movable do come from the thread, else from the settings', () => {
  const world = makeFakeWorld({ settings: { key: 'G', 'movable-do': true } });
  const thread = world.ctx.memory(musicMemory);
  const settings = settingsOf(world.ctx);
  expect(tuningOf(settings, thread)).toMatchObject({
    key: { tonic: 'G', mode: 'major' },
    isMovableDo: true,
    a4: 440,
  });

  thread.key = { tonic: 'D', mode: 'minor' };
  thread.movableDo = false;
  expect(tuningOf(settings, thread)).toMatchObject({ key: thread.key, isMovableDo: false });
});
