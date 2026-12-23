import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import type { MusicService } from '../../music/services';
import playDrum from '../blocks/play-drum';
import playEffect from '../blocks/play-effect';
import playNoise from '../blocks/play-noise';
import setDrum from '../blocks/set-drum';
import mapPitchToDrum from '../blocks/map-pitch-to-drum';
import setDrumVolume from '../blocks/set-drum-volume';
import { makeFakeThread, runBlock } from './fakes';

test('play-drum asks music to play that drum of the kit', () => {
  const thread = makeFakeThread();

  runBlock(playDrum, thread, { drum: 'snare' });

  expect(thread.happened).toEqual(['play drums.snare']);
});

test('play-drum with a name the kit lacks stops the thread with a kind error', () => {
  const thread = makeFakeThread();

  expect(() => runBlock(playDrum, thread, { drum: 'banjo' })).toThrow(
    new FakeFailure('unknownDrum', { name: 'banjo' }),
  );
  expect(thread.happened).toEqual([]);
});

test('play-drum finds a drum named with capitals and spaces, like a Value block may give it', () => {
  const thread = makeFakeThread();

  runBlock(playDrum, thread, { drum: ' Floor Tom ' });

  expect(thread.happened).toEqual(['play drums.floor-tom']);
});

test('play-effect asks music to play that sound effect', () => {
  const thread = makeFakeThread();

  runBlock(playEffect, thread, { effect: 'bubbles' });

  expect(thread.happened).toEqual(['play drums.bubbles']);
});

test('set-drum plays pitches as the drum inside its mouth, then puts pitches back', () => {
  const thread = makeFakeThread();

  runBlock(setDrum, thread, { drum: 'tom' });

  expect(thread.happened).toEqual(['pitches play drums.tom', 'mouth do', 'pitches play pitches']);
});

test('a set-drum inside another set-drum puts back the outer drum when it ends', () => {
  const thread = makeFakeThread();
  thread.ctx.service<MusicService>('music').setDrumForPitches(thread.ctx, 'drums.kick');

  runBlock(setDrum, thread, { drum: 'tom' });

  expect(thread.happened.at(-1)).toBe('pitches play drums.kick');
});

test('map-pitch-to-drum asks music to map the pitches in its mouth to that drum', () => {
  const thread = makeFakeThread();

  runBlock(mapPitchToDrum, thread, { drum: 'kick' });

  expect(thread.happened).toEqual(['map pitches to drums.kick', 'mouth do']);
});

test('set-drum passes on a signal from its mouth, like a break', () => {
  const thread = makeFakeThread('break');

  expect(runBlock(setDrum, thread, { drum: 'kick' })).toBe('break');
  expect(thread.happened.at(-1)).toBe('pitches play pitches');
});

test('play-noise asks music to play that noise, the way it plays a drum', () => {
  const thread = makeFakeThread();

  runBlock(playNoise, thread, { noise: 'pink-noise' });

  expect(thread.happened).toEqual(['play drums.pink-noise']);
});

test('play-noise with a drum name instead of a noise stops the thread with a kind error', () => {
  const thread = makeFakeThread();

  expect(() => runBlock(playNoise, thread, { noise: 'kick' })).toThrow(
    new FakeFailure('unknownDrum', { name: 'kick' }),
  );
});

test('set-drum-volume asks music to play that drum at that volume from now on', () => {
  const thread = makeFakeThread();

  runBlock(setDrumVolume, thread, { drum: 'hi-hat', volume: 80 });

  expect(thread.happened).toEqual(['volume of drums.hi-hat is 80']);
});

test('set-drum-volume with a name the kit lacks stops the thread with a kind error', () => {
  const thread = makeFakeThread();

  expect(() => runBlock(setDrumVolume, thread, { drum: 'banjo', volume: 80 })).toThrow(
    new FakeFailure('unknownDrum', { name: 'banjo' }),
  );
});
