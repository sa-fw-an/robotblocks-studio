import { makeFraction, readFraction } from '@rbs/plugin-api';
import type { SentMessage } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { HeardChange } from '../../score/services';
import { countPlays, hearChange, hearMessage, makeScore } from '../live-score';
import type { LiveScore } from '../live-score';
import { notePlayed } from './note-played';

// A change is what the score service reads of music's message, here always of thread 1.
type Heard = SentMessage | HeardChange;

function hearEach(score: LiveScore, heard: Heard[]): void {
  for (const each of heard) {
    if ('name' in each) hearMessage(score, each);
    else hearChange(score, 1, each);
  }
}

function hearAll(heard: Heard[]): LiveScore {
  const score = makeScore();
  hearEach(score, heard);
  return score;
}

const THREE_FOUR = { beatsPerBar: 3, beatValue: makeFraction(1, 4), top: 3, bottom: 4 };

const RUN_STARTED: SentMessage = { name: 'run.started', data: {}, runTime: 0 };

test('a played note lands on its thread with its pitches and the blocks that gave them', () => {
  const score = hearAll([notePlayed({ pitches: ['C♯ 4', 'E 4'], pitchBlocks: ['p1', 'p2'] })]);

  expect(score.threads[0]?.notes[0]).toMatchObject({
    start: 0,
    length: 0.5,
    block: 'n1',
    pitches: [
      { text: 'C♯ 4', block: 'p1' },
      { text: 'E 4', block: 'p2' },
    ],
  });
});

test('each pitch keeps the hertz music sent for it, in the same order', () => {
  const score = hearAll([
    notePlayed({ pitches: ['C 4', 'E 4'], pitchBlocks: ['p1', 'p2'], hz: [261.63, 329.63] }),
  ]);

  expect(score.threads[0]?.notes[0]?.pitches.map((pitch) => pitch.hz)).toEqual([261.63, 329.63]);
});

test('a pitch whose hertz music says a tie held on is heard as held, and the others as struck', () => {
  const score = hearAll([
    notePlayed({ pitches: ['C 4', 'E 4'], pitchBlocks: ['p1', 'p2'], hz: [261.63, 329.63] }),
    notePlayed({
      pitches: ['C 4', 'G 4'],
      pitchBlocks: ['p3', 'p4'],
      hz: [261.63, 392],
      heldHz: [261.63],
      start: 0.5,
      wholeNotesPlayed: '1/4',
    }),
  ]);

  const heard = score.threads[0]?.notes.map((note) => note.pitches.map((pitch) => pitch.isHeld));
  expect(heard).toEqual([
    [false, false],
    [true, false],
  ]);
});

test('threads are named by the run.threadStarted messages, in the order they start', () => {
  const score = hearAll([
    { name: 'run.threadStarted', data: { stack: 's1', name: 'melody' } },
    { name: 'run.threadStarted', data: { stack: 's2', name: '' } },
    notePlayed({ thread: 2 }),
  ]);

  expect(score.threads.map((thread) => [thread.id, thread.name])).toEqual([
    [1, 'melody'],
    [2, ''],
  ]);
  expect(score.threads[1]?.notes).toHaveLength(1);
});

const RUN_STOPPED: SentMessage = { name: 'run.stopped', data: {} };

test('Stop leaves the score as it is', () => {
  const score = hearAll([RUN_STARTED, notePlayed(), RUN_STOPPED]);

  expect(score.threads[0]?.notes).toHaveLength(1);
});

test('each pass of a looped part starts the score afresh', () => {
  const passEnded = { name: 'run.passEnded', data: {} };
  const score = hearAll([RUN_STARTED, notePlayed(), passEnded, RUN_STARTED, notePlayed()]);

  expect(score.threads[0]?.notes).toHaveLength(1);
});

test('a new run empties the score, and keeps the names of threads that start just before run.started', () => {
  const score = hearAll([
    { name: 'run.threadStarted', data: { stack: 's1', name: 'melody' } },
    RUN_STARTED,
    notePlayed(),
    RUN_STOPPED,
    { name: 'run.threadStarted', data: { stack: 's1', name: 'again' } },
    RUN_STARTED,
  ]);

  expect(score.threads).toMatchObject([{ id: 1, name: 'again', notes: [] }]);
});

test('the next run forgets the blocks changed from the score', () => {
  const score = hearAll([RUN_STARTED, notePlayed(), RUN_STOPPED]);
  score.changedBlocks.add('p1');

  hearMessage(score, RUN_STARTED);

  expect(score.changedBlocks.size).toBe(0);
});

test('a block is counted once for each note or move it played in the run', () => {
  const score = hearAll([notePlayed(), notePlayed({ start: 0.5 }), notePlayed({ block: 'n2' })]);

  expect(countPlays(score, 'n1')).toBe(2);
  expect(countPlays(score, 'p1')).toBe(3);
});

test('a turtle move lands on its thread at the run time it happened', () => {
  const score = hearAll([
    {
      name: 'turtle.moved',
      data: { thread: 1, block: 't1', kind: 'forward', amount: 100 },
      runTime: 1.5,
    },
  ]);

  expect(score.threads[0]?.moves).toMatchObject([
    { at: 1.5, block: 't1', kind: 'forward', amount: 100 },
  ]);
});

test('a message with a missing field is skipped', () => {
  const score = hearAll([
    notePlayed({ start: 'soon' }),
    { name: 'turtle.moved', data: { thread: 1, block: 't1', kind: 'jump' }, runTime: 0 },
  ]);

  expect(score.threads).toEqual([]);
});

test('notes count bars of 4/4 from their whole notes played', () => {
  const score = hearAll([
    notePlayed({ wholeNotesPlayed: '3/4' }),
    notePlayed({ wholeNotesPlayed: '1' }),
    notePlayed({ wholeNotesPlayed: '9/4' }),
  ]);

  expect(score.threads[0]?.notes.map((note) => note.bar)).toEqual([1, 2, 3]);
});

test('a key, meter or tempo set between notes goes on the next note, the later one of a kind winning', () => {
  const score = hearAll([
    notePlayed(),
    { key: { tonic: 'Eb', mode: 'major' } },
    { tempo: 100 },
    { tempo: 120 },
    notePlayed({ wholeNotesPlayed: '1/4' }),
    notePlayed({ wholeNotesPlayed: '1/2' }),
  ]);

  expect(score.threads[0]?.notes.map((note) => note.change)).toEqual([
    undefined,
    { key: { tonic: 'Eb', mode: 'major' }, tempo: 120 },
    undefined,
  ]);
});

test('a new meter starts a new bar at the next note and counts bars of its length', () => {
  const score = hearAll([
    notePlayed({ wholeNotesPlayed: '1/4' }),
    { meter: THREE_FOUR },
    notePlayed({ wholeNotesPlayed: '1/2' }),
    notePlayed({ wholeNotesPlayed: '5/4' }),
  ]);

  expect(score.threads[0]?.notes.map((note) => note.bar)).toEqual([1, 2, 3]);
});

test('setting the same meter again starts no new bar', () => {
  const meter = { meter: THREE_FOUR };
  const score = hearAll([
    meter,
    notePlayed(),
    meter,
    notePlayed({ wholeNotesPlayed: '1/4' }),
    meter,
    notePlayed({ wholeNotesPlayed: '1/2' }),
    notePlayed({ wholeNotesPlayed: '3/4' }),
  ]);

  expect(score.threads[0]?.notes.map((note) => note.bar)).toEqual([1, 1, 1, 2]);
});

test('a meter changed and changed back before the next note starts no new bar', () => {
  const score = hearAll([
    { meter: THREE_FOUR },
    notePlayed(),
    { meter: { beatsPerBar: 2, beatValue: makeFraction(1, 4), top: 2, bottom: 4 } },
    { meter: THREE_FOUR },
    notePlayed({ wholeNotesPlayed: '1/4' }),
  ]);

  expect(score.threads[0]?.notes.map((note) => note.bar)).toEqual([1, 1]);
});

function hearWithPickup(pickup: string, heard: Heard[]): LiveScore {
  const score = hearAll([{ name: 'run.threadStarted', data: { stack: 's1' } }]);
  const thread = score.threads[0];
  if (thread !== undefined) thread.pickup = readFraction(pickup);
  hearEach(score, heard);
  return score;
}

test('notes in a pickup are in bar 0, and bar 1 starts at its end', () => {
  const score = hearWithPickup('1/4', [
    notePlayed(),
    notePlayed({ wholeNotesPlayed: '1/4' }),
    notePlayed({ wholeNotesPlayed: '5/4' }),
  ]);

  expect(score.threads[0]?.notes.map((note) => note.bar)).toEqual([0, 1, 2]);
});

test('a meter set before the first note keeps the pickup and counts bars of its length', () => {
  const score = hearWithPickup('1/4', [
    { meter: THREE_FOUR },
    notePlayed(),
    notePlayed({ wholeNotesPlayed: '1/4' }),
    notePlayed({ wholeNotesPlayed: '1' }),
  ]);

  expect(score.threads[0]?.notes.map((note) => note.bar)).toEqual([0, 1, 2]);
});

test('a pickup as long as a bar is no pickup', () => {
  const score = hearWithPickup('1', [notePlayed(), notePlayed({ wholeNotesPlayed: '1' })]);

  expect(score.threads[0]?.notes.map((note) => note.bar)).toEqual([1, 2]);
});

test('a program that starts thousands of threads does not slow the score down', () => {
  const started: SentMessage = { name: 'run.threadStarted', data: { name: 'one', stack: 's1' } };

  const score = hearAll(Array.from({ length: 100_000 }, () => started));

  expect(score.threads).toHaveLength(100_000);
});
