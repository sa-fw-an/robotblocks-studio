import { expect, test } from 'vitest';
import type { MusicService } from '../../music/services';
import playDrum from '../blocks/play-drum';
import playEffect from '../blocks/play-effect';
import setDrum from '../blocks/set-drum';
import { FakeFailure, makeFakeThread, runBlock } from './fakes';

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

test('set-drum passes on a signal from its mouth, like a break', () => {
  const thread = makeFakeThread('break');

  expect(runBlock(setDrum, thread, { drum: 'kick' })).toBe('break');
  expect(thread.happened.at(-1)).toBe('pitches play pitches');
});
