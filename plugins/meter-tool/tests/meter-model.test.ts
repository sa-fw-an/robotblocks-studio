import { expect, test } from 'vitest';
import { meterBlocks } from '../meter-blocks';
import { makeMeter, readBeatValue, readSetMeter, toggleStrongBeat } from '../meter-model';
import { beatMilliseconds } from '../use-meter-player';

const QUARTER = { top: 1, bottom: 4 };
const EIGHTH = { top: 1, bottom: 8 };
const DOTTED_QUARTER = { top: 3, bottom: 8 };

test('a new meter gets strong beats 1 and 3 in 4/4, 1 and 4 in 6/8, else 1', () => {
  expect(makeMeter(4, QUARTER).strongBeats).toEqual([1, 3]);
  expect(makeMeter(6, EIGHTH).strongBeats).toEqual([1, 4]);
  expect(makeMeter(5, QUARTER).strongBeats).toEqual([1]);
  expect(makeMeter(2, DOTTED_QUARTER).strongBeats).toEqual([1]);
});

test('beats stay from 1 to 16, and the beat value keeps any whole top and bottom from 1', () => {
  expect(makeMeter(40, { top: 3, bottom: 64 })).toMatchObject({
    beats: 16,
    beatValue: { top: 3, bottom: 64 },
  });
  expect(makeMeter(0, { top: 0, bottom: 0 })).toMatchObject({
    beats: 1,
    beatValue: { top: 1, bottom: 1 },
  });
});

test('toggling a beat makes it strong, in order, and toggling again makes it weak', () => {
  const meter = toggleStrongBeat(makeMeter(4, QUARTER), 2);

  expect(meter.strongBeats).toEqual([1, 2, 3]);
  expect(toggleStrongBeat(meter, 2).strongBeats).toEqual([1, 3]);
});

test('a note value slot reads as the beat value, exactly, typed or as a number', () => {
  expect(readBeatValue('1/8')).toEqual(EIGHTH);
  expect(readBeatValue('3/8')).toEqual(DOTTED_QUARTER);
  expect(readBeatValue(0.5)).toEqual({ top: 1, bottom: 2 });
  expect(readBeatValue('nonsense')).toEqual(QUARTER);
  expect(readBeatValue('-1/4')).toEqual(QUARTER);
});

test('a set-meter block gives the starting meter; none gives 4/4', () => {
  expect(readSetMeter({ beats: 3, value: '1/4' })).toEqual({
    beats: 3,
    beatValue: QUARTER,
    strongBeats: [1],
  });
  expect(readSetMeter(undefined)).toEqual({ beats: 4, beatValue: QUARTER, strongBeats: [1, 3] });
});

test('the blocks are set-meter, then an on-strong-beat for each strong beat', () => {
  expect(meterBlocks(makeMeter(6, EIGHTH))).toEqual([
    { name: 'music.set-meter', slots: { beats: 6, value: '1/8' } },
    { name: 'music.on-strong-beat', slots: { beat: 1, action: 'action' } },
    { name: 'music.on-strong-beat', slots: { beat: 4, action: 'action' } },
  ]);
});

test('2 beats of 3/8, 3/4 and 6/8 each come back from set-meter to set-meter unchanged', () => {
  for (const slots of [
    { beats: 2, value: '3/8' },
    { beats: 3, value: '1/4' },
    { beats: 6, value: '1/8' },
  ]) {
    expect(meterBlocks(readSetMeter(slots))[0]?.slots).toEqual(slots);
  }
});

test('a whole beat value is written as a number, as a note value slot saves it', () => {
  expect(meterBlocks(makeMeter(2, { top: 2, bottom: 2 }))[0]?.slots).toEqual({
    beats: 2,
    value: 1,
  });
});

test('a quarter-note beat lasts two thirds of a second at 90 quarter notes a minute; a 3/8 beat, one second', () => {
  expect(beatMilliseconds(QUARTER, 90)).toBeCloseTo(666.67);
  expect(beatMilliseconds(EIGHTH, 90)).toBeCloseTo(333.33);
  expect(beatMilliseconds(DOTTED_QUARTER, 90)).toBeCloseTo(1000);
});
