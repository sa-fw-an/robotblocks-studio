import { expect, test } from 'vitest';
import defineMode from '../blocks/define-mode';
import note from '../blocks/note';
import numberToOctave from '../blocks/number-to-octave';
import numberToPitch from '../blocks/number-to-pitch';
import pitch from '../blocks/pitch';
import pitchAs from '../blocks/pitch-as';
import pitchNumber from '../blocks/pitch-number';
import setPitchNumberOffset from '../blocks/set-pitch-number-offset';
import setTemperament from '../blocks/set-temperament';
import musicMemory from '../memory';
import { makeMusicService } from '../music-service';
import { makeFakeApi } from './fake-api';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';
import type { FakeWorld } from './fake-world';

const C4 = { name: 'C', octave: 4 };
const NINETEEN_STEPS = Array.from({ length: 19 }, (_step, step) => step);

function inTemperament(temperament: string): FakeWorld {
  const world = makeFakeWorld();
  runBlock(setTemperament, world, { temperament, base: C4 });
  return world;
}

function playedNames(world: FakeWorld): unknown[] {
  return world.sent
    .filter((message) => message.name === 'music.notePlayed')
    .map((message) => (message.data as { pitches: string[] }).pitches[0]);
}

test('in equal-19 pitch numbers 0 to 18 play the 19 steps of the octave above C4', () => {
  const world = inTemperament('equal-19');

  for (const number of NINETEEN_STEPS) runBlock(pitchNumber, world, { number });

  const hertz = world.sound.notes.map((booking) => booking.hz);
  // A4 is 14 steps above C4 in 19 steps.
  const expected = NINETEEN_STEPS.map((step) => 440 * 2 ** ((step - 14) / 19));
  hertz.forEach((hz, index) => {
    expect(hz).toBeCloseTo(expected[index] ?? 0, 8);
  });
});

test('in equal-19 pitch numbers are named by their step, plain letters first, then flats', () => {
  const world = inTemperament('equal-19');

  for (const number of [0, 1, 2, 3, 7, 18, 19]) runBlock(pitchNumber, world, { number });

  expect(playedNames(world)).toEqual(['do 4', 'do♯ 4', 're♭ 4', 're 4', 'fa♭ 4', 'do♭ 5', 'do 5']);
});

test('in equal-31 a step with no single sharp or flat is named with a double one', () => {
  const world = inTemperament('equal-31');

  runBlock(pitchNumber, world, { number: 1 });

  expect(playedNames(world)).toEqual(['re♭♭ 4']);
});

test('number-to-pitch names the same pitch pitch-number plays in equal-19', () => {
  const world = inTemperament('equal-19');

  expect(runBlock(numberToPitch, world, { number: 2 })).toEqual({ name: 'reb', octave: 4 });
});

test('in equal-19 pitch-as reads a pitch back as the pitch number that plays it', () => {
  const world = inTemperament('equal-19');

  expect(runBlock(pitchAs, world, { pitch: { name: 'reb', octave: 4 }, as: 'pitch-number' })).toBe(
    2,
  );
  expect(runBlock(pitchAs, world, { pitch: { name: 'C', octave: 5 }, as: 'pitch-number' })).toBe(
    19,
  );
});

test('in equal-19 another thread reads the last pitch as the pitch number that played it', () => {
  const player = makeFakeWorld({ mouths: [mouthOf([pitchNumber, { number: 18 }])] });
  runBlock(setTemperament, player, { temperament: 'equal-19', base: C4 });
  runBlock(note, player, { value: '1/4' });
  const reader = makeFakeWorld();
  reader.ctx.memoryOf = (_thread, definition) => player.ctx.memory(definition);

  const music = makeMusicService(makeFakeApi({ sound: reader.sound }).api);

  expect(music.readPlayed(reader.ctx, 2)?.pitchNumber).toBe(18);
});

test('in equal-19 set-pitch-number-offset keeps its own step: after D♯4, 0 is re♯ 4, not mi♭ 4', () => {
  const world = inTemperament('equal-19');

  runBlock(setPitchNumberOffset, world, { pitch: { name: 'D#', octave: 4 } });
  runBlock(pitchNumber, world, { number: 0 });

  expect(playedNames(world)).toEqual(['re♯ 4']);
  expect(runBlock(pitchAs, world, { pitch: { name: 'D#', octave: 4 }, as: 'pitch-number' })).toBe(
    0,
  );
});

const QUARTER_TONES = Array.from({ length: 24 }, (_step, step) => String(2 ** (step / 24)));

function inQuarterTones(
  world = makeFakeWorld({ settings: { 'custom-temperament': QUARTER_TONES.join(' ') } }),
) {
  runBlock(setTemperament, world, { temperament: 'custom', base: C4 });
  return world;
}

test('in a custom temperament of 24 steps pitch numbers 0 to 24 play every one of its steps', () => {
  const world = inQuarterTones();
  const steps = Array.from({ length: 25 }, (_step, step) => step);

  for (const number of steps) runBlock(pitchNumber, world, { number });

  const c4 = 440 * 2 ** (-9 / 12);
  // The ratios typed as decimals are read as fractions, so the hertz are near, not exact.
  const hertz = world.sound.notes.map((booking) => booking.hz);
  hertz.forEach((hz, index) => {
    expect(hz).toBeCloseTo(c4 * 2 ** ((steps[index] ?? 0) / 24), 2);
  });
});

test('in a custom temperament of 24 steps number-to-pitch plays what pitch-number plays', () => {
  const world = inQuarterTones();

  for (const number of [1, 13, -3]) {
    runBlock(pitchNumber, world, { number });
    runBlock(pitch, world, { pitch: Number(runBlock(numberToPitch, world, { number })) });
  }

  const hertz = world.sound.notes.map((booking) => booking.hz);
  expect(hertz).toHaveLength(6);
  for (let index = 0; index < hertz.length; index += 2) {
    expect(hertz[index + 1]).toBeCloseTo(hertz[index] ?? 0, 10);
  }
});

test('in a custom temperament of 24 steps pitch-as and number-to-octave read the steps back', () => {
  const world = inQuarterTones();

  for (const number of [1, 13, -3]) {
    const numbered = Number(runBlock(numberToPitch, world, { number }));
    expect(runBlock(pitchAs, world, { pitch: numbered, as: 'pitch-number' })).toBe(number);
  }
  expect(runBlock(pitchAs, world, { pitch: { name: 'D', octave: 4 }, as: 'pitch-number' })).toBe(4);
  expect(runBlock(numberToOctave, world, { number: 23 })).toBe(4);
  expect(runBlock(numberToOctave, world, { number: 24 })).toBe(5);
});

test('in a custom temperament of 24 steps another thread reads the last pitch as its step', () => {
  const settings = { 'custom-temperament': QUARTER_TONES.join(' ') };
  const player = inQuarterTones(
    makeFakeWorld({ settings, mouths: [mouthOf([pitchNumber, { number: 13 }])] }),
  );
  runBlock(note, player, { value: '1/4' });
  const reader = inQuarterTones();
  reader.ctx.memoryOf = (_thread, definition) => player.ctx.memory(definition);

  const music = makeMusicService(makeFakeApi({ sound: reader.sound, settings }).api);

  expect(music.readPlayed(reader.ctx, 2)?.pitchNumber).toBe(13);
});

test('in a custom temperament of 7 steps define-mode counts pitch numbers 0 to 6 as semitones', () => {
  const sevenSteps = Array.from({ length: 7 }, (_step, step) => String(2 ** (step / 7)));
  const numbers = Array.from({ length: 7 }, (_step, step) => step);
  const world = makeFakeWorld({
    settings: { 'custom-temperament': sevenSteps.join(' ') },
    mouths: [
      mouthOf(
        ...numbers.map((number): [typeof pitchNumber, { number: number }] => [
          pitchNumber,
          { number },
        ]),
      ),
    ],
  });
  runBlock(setTemperament, world, { temperament: 'custom', base: C4 });

  runBlock(defineMode, world, { name: 'mine' });

  expect(world.ctx.memory(musicMemory).modes['mine']).toEqual({
    offsets: numbers,
    stepsPerOctave: 12,
  });
});
