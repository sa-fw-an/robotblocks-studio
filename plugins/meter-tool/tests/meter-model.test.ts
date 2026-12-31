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

test('a new meter gets strong beats 1 and 3 in 4/4, 1 and 4 in 6/8, else 1', () => {
  expect(makeMeter(4, QUARTER).strongBeats).toEqual([1, 3]);
  expect(makeMeter(6, EIGHTH).strongBeats).toEqual([1, 4]);
  expect(makeMeter(5, QUARTER).strongBeats).toEqual([1]);
  expect(makeMeter(2, DOTTED_QUARTER).strongBeats).toEqual([1]);
});

test('a compound meter counted in small beats is strong on the first of each three: 9/8, 12/8 and 9/16', () => {
  expect(makeMeter(9, EIGHTH).strongBeats).toEqual([1, 4, 7]);
  expect(makeMeter(12, EIGHTH).strongBeats).toEqual([1, 4, 7, 10]);
  expect(makeMeter(9, { top: 1, bottom: 16 }).strongBeats).toEqual([1, 4, 7]);
});

test('any meter of 4 beats is strong on 1 and 3, like 12/8 counted in four dotted quarter notes', () => {
  expect(makeMeter(4, DOTTED_QUARTER).strongBeats).toEqual([1, 3]);
  expect(makeMeter(4, { top: 1, bottom: 2 }).strongBeats).toEqual([1, 3]);
});

test('3/8 and 5/8, 7/8, 3/2, 2/2 and a 1-beat meter start strong only on 1', () => {
  expect(makeMeter(3, EIGHTH).strongBeats).toEqual([1]);
  expect(makeMeter(5, EIGHTH).strongBeats).toEqual([1]);
  expect(makeMeter(7, EIGHTH).strongBeats).toEqual([1]);
  expect(makeMeter(3, { top: 1, bottom: 2 }).strongBeats).toEqual([1]);
  expect(makeMeter(2, { top: 1, bottom: 2 }).strongBeats).toEqual([1]);
  expect(makeMeter(1, QUARTER).strongBeats).toEqual([1]);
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

test('the blocks are set-meter, then an on-strong-beat for each strong beat when there is an action for them', () => {
  const onOne = { name: 'music.on-strong-beat', slots: { beat: 1, action: 'clap' } };

  expect(meterBlocks(makeMeter(6, EIGHTH), [{ id: 'one', block: onOne }])).toEqual([
    { name: 'music.set-meter', slots: { beats: 6, value: '1/8' } },
    { name: 'music.on-strong-beat', slots: { beat: 1, action: 'clap' } },
    { name: 'music.on-strong-beat', slots: { beat: 4, action: 'clap' } },
  ]);
});

test('2 beats of 3/8, 3/4 and 6/8 each come back from set-meter to set-meter unchanged', () => {
  for (const slots of [
    { beats: 2, value: '3/8' },
    { beats: 3, value: '1/4' },
    { beats: 6, value: '1/8' },
  ]) {
    expect(meterBlocks(readSetMeter(slots), [])[0]?.slots).toEqual(slots);
  }
});

test('a whole beat value is written as a number, as a note value slot saves it', () => {
  expect(meterBlocks(makeMeter(2, { top: 2, bottom: 2 }), [])[0]?.slots).toEqual({
    beats: 2,
    value: 1,
  });
});

test('a quarter-note beat lasts two thirds of a second at 90 quarter notes a minute; a 3/8 beat, one second', () => {
  expect(beatMilliseconds(QUARTER, 90)).toBeCloseTo(666.67);
  expect(beatMilliseconds(EIGHTH, 90)).toBeCloseTo(333.33);
  expect(beatMilliseconds(DOTTED_QUARTER, 90)).toBeCloseTo(1000);
});

test('rare meters come back from set-meter to set-meter unchanged: 5/8, 7/8, 12/8 in four, 3/2, 2/2, 9/16 and 1 beat', () => {
  for (const slots of [
    { beats: 5, value: '1/8' },
    { beats: 7, value: '1/8' },
    { beats: 4, value: '3/8' },
    { beats: 3, value: '1/2' },
    { beats: 2, value: '1/2' },
    { beats: 9, value: '1/16' },
    { beats: 1, value: '1/4' },
  ]) {
    expect(meterBlocks(readSetMeter(slots), [])[0]?.slots).toEqual(slots);
  }
});

test('a cut-time beat saved as the number 0.5 reads as 1/2 and is written back as 1/2', () => {
  expect(meterBlocks(readSetMeter({ beats: 2, value: 0.5 }), [])[0]?.slots).toEqual({
    beats: 2,
    value: '1/2',
  });
});

test('each beat lasts its note value: at 90, 1/8 a third of a second, 1/2 four thirds, 1/16 a sixth', () => {
  expect(beatMilliseconds(EIGHTH, 90)).toBeCloseTo(333.33);
  expect(beatMilliseconds({ top: 1, bottom: 2 }, 90)).toBeCloseTo(1333.33);
  expect(beatMilliseconds({ top: 1, bottom: 16 }, 90)).toBeCloseTo(166.67);
});

test('a beat value typed far too big stops at 10,000', () => {
  expect(makeMeter(4, { top: 1e308, bottom: 4 }).beatValue).toEqual({ top: 10_000, bottom: 4 });
});
