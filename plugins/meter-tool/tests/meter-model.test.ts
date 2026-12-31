import { expect, test } from 'vitest';
import { meterBlocks } from '../meter-blocks';
import { makeMeter, readBeatValue, readSetMeter, toggleStrongBeat } from '../meter-model';
import type { Fraction } from '@rbs/plugin-api';
import { barSteps } from '../use-meter-player';

const QUARTER = { top: 1, bottom: 4 };
const EIGHTH = { top: 1, bottom: 8 };
const DOTTED_QUARTER = { top: 3, bottom: 8 };

// How long the preview's first beat of this note value lasts at this tempo.
function beatMilliseconds(beatValue: Fraction, bpm: number): number {
  const tempo = {
    projectTempo: () => bpm,
    secondsOf: (quarters: number) => (quarters * 60) / bpm,
    isTempo: () => true,
  };
  return (barSteps(makeMeter(4, beatValue), tempo)[0]?.seconds ?? 0) * 1000;
}

test('a new meter is strong on the first beat of each three from 6 beats up, on 1 and 3 in 4, else on 1', () => {
  const strongBeatsOf = (beats: number) => makeMeter(beats, EIGHTH).strongBeats;

  expect(strongBeatsOf(4)).toEqual([1, 3]);
  expect(strongBeatsOf(6)).toEqual([1, 4]);
  expect(strongBeatsOf(9)).toEqual([1, 4, 7]);
  expect(strongBeatsOf(12)).toEqual([1, 4, 7, 10]);
  for (const beats of [1, 2, 3, 5, 7]) expect(strongBeatsOf(beats)).toEqual([1]);
});

test('beats stay from 1 to 16, and the numbers of the beat value from 1 to 10,000', () => {
  expect(makeMeter(40, { top: 3, bottom: 64 })).toMatchObject({
    beats: 16,
    beatValue: { top: 3, bottom: 64 },
  });
  expect(makeMeter(0, { top: 0, bottom: 0 })).toMatchObject({
    beats: 1,
    beatValue: { top: 1, bottom: 1 },
  });
  expect(makeMeter(4, { top: 1e308, bottom: 4 }).beatValue).toEqual({ top: 10_000, bottom: 4 });
});

test('a beat too short to hear lasts half a millisecond, so a bar never books beats without end', () => {
  expect(beatMilliseconds({ top: 1, bottom: 10_000 }, 1000)).toBe(0.5);
  expect(beatMilliseconds({ top: 1, bottom: 256 }, 1000)).toBeCloseTo(0.9375, 9);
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

test('the blocks are set-meter, then an on-strong-beat for each strong beat when there is an action for them', () => {
  const onOne = { name: 'music.on-strong-beat', slots: { beat: 1, action: 'clap' } };

  expect(meterBlocks(makeMeter(6, EIGHTH), [{ id: 'one', block: onOne }])).toEqual([
    { name: 'music.set-meter', slots: { beats: 6, value: '1/8' } },
    { name: 'music.on-strong-beat', slots: { beat: 1, action: 'clap' } },
    { name: 'music.on-strong-beat', slots: { beat: 4, action: 'clap' } },
  ]);
});

test('a set-meter comes back as it was: a half as text, a whole beat value as a number', () => {
  const writtenBack = (beats: number, value: string | number) =>
    meterBlocks(readSetMeter({ beats, value }), [])[0]?.slots;

  expect(writtenBack(2, '3/8')).toEqual({ beats: 2, value: '3/8' });
  expect(writtenBack(1, '1/4')).toEqual({ beats: 1, value: '1/4' });
  expect(writtenBack(2, 0.5)).toEqual({ beats: 2, value: '1/2' });
  expect(writtenBack(2, 1)).toEqual({ beats: 2, value: 1 });
});

test('each beat lasts its note value: at 90, 1/4 two thirds of a second, 3/8 one, 1/16 a sixth', () => {
  expect(beatMilliseconds(QUARTER, 90)).toBeCloseTo(666.67);
  expect(beatMilliseconds(DOTTED_QUARTER, 90)).toBeCloseTo(1000);
  expect(beatMilliseconds({ top: 1, bottom: 16 }, 90)).toBeCloseTo(166.67);
});
