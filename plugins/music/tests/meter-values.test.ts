import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import beatFactor from '../blocks/beat-factor';
import currentMeter from '../blocks/current-meter';
import freeTime from '../blocks/free-time';
import masterTempo from '../blocks/master-tempo';
import note from '../blocks/note';
import setMeter from '../blocks/set-meter';
import setTempo from '../blocks/set-tempo';
import tempo from '../blocks/tempo';
import tempoFor from '../blocks/tempo-for';
import { makeFakeWorld, mouthOf, runBlock, runInside } from './fake-world';

test('tempo for plays the notes inside at its tempo, then goes back to the tempo before', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([note, { value: '1/4' }])] });

  runBlock(tempoFor, world, { bpm: 120, 'beat-value': '1/4' });
  runBlock(note, world, { value: '1/4' });

  // 1/4 at 120 is 1/2 second, then 1/4 at the setting's 90 is 2/3 second.
  expect(world.now).toBe(1 / 2 + 2 / 3);
  expect(world.sent.filter((message) => message.name === 'music.tempoChanged')).toMatchObject([
    { runTime: 0, data: { bpm: 120, isMaster: false } },
    { runTime: 1 / 2, data: { bpm: 90, isMaster: false } },
  ]);
});

test('tempo for inside a set tempo goes back to that tempo, not the setting', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([note, { value: '1/4' }])] });
  runBlock(setTempo, world, { bpm: 60, 'beat-value': '1/4' });

  runBlock(tempoFor, world, { bpm: 120, 'beat-value': '1/4' });

  expect(runBlock(tempo, world)).toBe(60);
});

test("tempo is this thread's tempo, else the master tempo, in quarter notes per minute", () => {
  const world = makeFakeWorld();
  expect(runBlock(tempo, world)).toBe(90);

  runBlock(masterTempo, world, { bpm: 60, 'beat-value': '1/2' });
  expect(runBlock(tempo, world)).toBe(120);

  runBlock(setTempo, world, { bpm: 100, 'beat-value': '1/4' });
  expect(runBlock(tempo, world)).toBe(100);
});

test('beat factor is how many beats the note it is inside lasts; outside, the last note, as in v3', () => {
  let insideNote: unknown;
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        insideNote = yield* runInside(beatFactor, ctx);
        return undefined;
      },
    ],
  });
  runBlock(setMeter, world, { beats: 6, value: '1/8' });

  runBlock(note, world, { value: '1/4' });

  expect(insideNote).toEqual(makeFraction(2, 1));
  expect(runBlock(beatFactor, world)).toEqual(makeFraction(2, 1));
  expect(runBlock(beatFactor, makeFakeWorld())).toBe(0);
});

test('current meter is written as v3 writes it: 4:4, 3:8, and beats per whole note for 3/8 beats', () => {
  const world = makeFakeWorld();
  expect(runBlock(currentMeter, world)).toBe('4:4');

  runBlock(setMeter, world, { beats: 3, value: '1/8' });
  expect(runBlock(currentMeter, world)).toBe('3:8');

  runBlock(setMeter, world, { beats: 2, value: '3/8' });
  expect(runBlock(currentMeter, world)).toBe(`2:${String(8 / 3)}`);
});

test('free time runs the blocks inside as usual, each note at its exact time', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }], [note, { value: '1/8' }])],
  });

  runBlock(freeTime, world);

  expect(world.sent.map((message) => message.runTime)).toEqual([0, 2 / 3]);
  expect(world.now).toBe(1);
});
