import { expect, test } from 'vitest';
import { meterBlocks } from '../meter-blocks';
import { makeMeter, readBeatNote, readSetMeter, toggleStrongBeat } from '../meter-model';
import { beatMilliseconds } from '../use-meter-player';

test('a new meter gets v3’s strong beats: 1 and 3 in 4/4, 1 and 4 in 6/8, else 1', () => {
  expect(makeMeter(4, 4).strongBeats).toEqual([1, 3]);
  expect(makeMeter(6, 8).strongBeats).toEqual([1, 4]);
  expect(makeMeter(5, 4).strongBeats).toEqual([1]);
});

test('beats stay from 1 to 16 and the beat value from 1/1 to 1/32, v3’s limits', () => {
  expect(makeMeter(40, 64)).toMatchObject({ beats: 16, beatNote: 32 });
});

test('toggling a beat makes it strong, in order, and toggling again makes it weak', () => {
  const meter = toggleStrongBeat(makeMeter(4, 4), 2);

  expect(meter.strongBeats).toEqual([1, 2, 3]);
  expect(toggleStrongBeat(meter, 2).strongBeats).toEqual([1, 3]);
});

test('a note value slot reads as the bottom of the meter, typed or as a number', () => {
  expect(readBeatNote('1/8')).toBe(8);
  expect(readBeatNote(0.5)).toBe(2);
  expect(readBeatNote('nonsense')).toBe(4);
});

test('a set-meter block gives the starting meter; none gives 4/4', () => {
  expect(readSetMeter({ beats: 3, value: '1/4' })).toEqual({
    beats: 3,
    beatNote: 4,
    strongBeats: [1],
  });
  expect(readSetMeter(undefined)).toEqual({ beats: 4, beatNote: 4, strongBeats: [1, 3] });
});

test('the blocks are set-meter, then an on-strong-beat for each strong beat, as v3 saves', () => {
  expect(meterBlocks(makeMeter(6, 8))).toEqual([
    { name: 'music.set-meter', slots: { beats: 6, value: '1/8' } },
    { name: 'music.on-strong-beat', slots: { beat: 1, action: 'action' } },
    { name: 'music.on-strong-beat', slots: { beat: 4, action: 'action' } },
  ]);
});

test('a quarter-note beat lasts two thirds of a second at 90 quarter notes a minute', () => {
  expect(beatMilliseconds(4, 90)).toBeCloseTo(666.67);
  expect(beatMilliseconds(8, 90)).toBeCloseTo(333.33);
});
