import { expect, test } from 'vitest';
import { recordingBlocks, recordingPreview } from '../slide-blocks';
import { readSteps } from '../slide-path';

const SIXTEENTH = 100;

test('a path is read once every sixteenth, and a pitch that stays is one long step', () => {
  const path = [
    { time: 0, hz: 440 },
    { time: 90, hz: 460 },
    { time: 190, hz: 480 },
    { time: 500, hz: null },
  ];

  expect(readSteps(path, SIXTEENTH)).toEqual([
    { hz: 440, sixteenths: 1 },
    { hz: 460, sixteenths: 1 },
    { hz: 480, sixteenths: 3 },
  ]);
});

test('a short tap is still one step', () => {
  const path = [
    { time: 0, hz: 440 },
    { time: 20, hz: null },
  ];

  expect(readSteps(path, SIXTEENTH)).toEqual([{ hz: 440, sixteenths: 1 }]);
});

const TWO_SLIDES = [
  { hz: 440, sixteenths: 1 },
  { hz: 466.1638, sixteenths: 3 },
  { hz: null, sixteenths: 2 },
  { hz: 220, sixteenths: 4 },
];

function note(value: string, inside: object) {
  return { name: 'music.note', slots: { value }, inside: { do: [inside] } };
}

test('each slide is written as notes in a glide, with a rest between the slides', () => {
  const hertz = (hz: number) => ({ name: 'music.hertz', slots: { hz } });

  expect(recordingBlocks(TWO_SLIDES)).toEqual([
    {
      name: 'music.glide',
      slots: { length: '1/16' },
      inside: { do: [note('1/16', hertz(440)), note('3/16', hertz(466.16))] },
    },
    note('1/8', { name: 'music.rest' }),
    note('1/4', hertz(220)),
  ]);
});

test('Play slides from each pitch to the next, but not across a rest', () => {
  const steps = recordingPreview(TWO_SLIDES, 0.1);

  expect(steps.map((step) => step.notes[0]?.glide)).toEqual([
    undefined,
    { fromHz: 440, seconds: 0.1 },
    undefined,
    undefined,
  ]);
});
