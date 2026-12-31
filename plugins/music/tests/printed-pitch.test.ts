import { expect, test } from 'vitest';
import pitchAs from '../blocks/pitch-as';
import { printedPitchText } from '../printed-pitch';
import { makeFakeWorld, runBlock } from './fake-world';

test('a pitch prints as letter and octave: do 4 is C4, fa♯ 4 is F♯4, sol♭ 4 is G♭4', () => {
  const world = makeFakeWorld();

  const texts = [
    { name: 'do', octave: 4 },
    { name: 'fa#', octave: 4 },
    { name: 'solb', octave: 4 },
    { name: 'Bb', octave: 3 },
  ].map((value) => printedPitchText(world.ctx, value));

  expect(texts).toEqual(['C4', 'F♯4', 'G♭4', 'B♭3']);
  expect(printedPitchText(world.ctx, { hue: 10 })).toBeUndefined();
});

test('with movable do in F major, F♯ keeps its own letter when printed and read as a letter name', () => {
  const world = makeFakeWorld({ settings: { key: 'F', mode: 'major', 'movable-do': true } });
  const pitch = { name: 'F#', octave: 4 };

  expect(printedPitchText(world.ctx, pitch)).toBe('F♯4');
  expect(runBlock(pitchAs, world, { pitch, as: 'alphabet' })).toBe('F♯');
});

test('with movable do in G major, do 4 prints as G3, the pitch it plays', () => {
  const world = makeFakeWorld({ settings: { key: 'G', mode: 'major', 'movable-do': true } });

  expect(printedPitchText(world.ctx, { name: 'do', octave: 4 })).toBe('G3');
});
