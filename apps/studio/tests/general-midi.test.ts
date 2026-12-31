import { expect, test } from 'vitest';
import type { ScoreService } from '../../../plugins/score/services';
import { startTestBase } from './test-base';

const base = await startTestBase(['score', 'drums']);
const score = base.kernel.apiFor('score').services.get<ScoreService>('score');

// Every instrument with a General MIDI program of its own.
const INSTRUMENTS_WITH_A_PROGRAM = [
  'piano',
  'celeste',
  'vibraphone',
  'xylophone',
  'dulcimer',
  'harmonium',
  'guitar',
  'acoustic-guitar',
  'electric-guitar',
  'bass',
  'violin',
  'viola',
  'cello',
  'double-bass',
  'koto',
  'trumpet',
  'trombone',
  'tuba',
  'saxophone',
  'oboe',
  'bassoon',
  'clarinet',
  'flute',
  'square',
  'triangle',
  'sine',
  'electronic-synth',
  'fm',
  'sitar',
  'banjo',
].map((name) => `sound.${name}`);

// Every drum with a General MIDI drum key of its own.
const DRUMS_WITH_A_KEY = [
  'bass-drum',
  'kick',
  'snare',
  'hard-snare',
  'clap',
  'floor-tom',
  'low-tom',
  'mid-tom',
  'high-tom',
  'hi-hat',
  'pedal-hi-hat',
  'open-hi-hat',
  'crash',
  'ride-bell',
  'finger-cymbals',
  'splash',
  'cow-bell',
  'slap',
  'cup-drum',
  'darbuka-drum',
  'chime',
  'triangle-bell',
  'raindrop',
].map((name) => `drums.${name}`);

test('every instrument and drum with a number of its own reads back from a MIDI file as itself', () => {
  const instruments = INSTRUMENTS_WITH_A_PROGRAM.map((name) =>
    score.instrumentOf(score.programOf(name)),
  );
  const drums = DRUMS_WITH_A_KEY.map((name) => score.drumOf(score.placeDrum(name).midiKey));

  expect(instruments).toEqual(INSTRUMENTS_WITH_A_PROGRAM);
  expect(drums).toEqual(DRUMS_WITH_A_KEY);
});

test('instruments write the General MIDI program of the same name, counted from 0', () => {
  const programs = ['sound.piano', 'sound.violin', 'sound.flute', 'sound.square', 'sound.sawtooth'];

  expect(programs.map((instrument) => score.programOf(instrument))).toEqual([0, 40, 73, 80, 81]);
});

test('drums write the General MIDI drum key of the same name, like the slap as Slap, not Electric Snare', () => {
  const drums = ['drums.snare', 'drums.hard-snare', 'drums.slap', 'drums.cup-drum', 'drums.taiko'];

  expect(drums.map((drum) => score.placeDrum(drum).midiKey)).toEqual([38, 40, 28, 60, 41]);
});

test('the sawtooth writes 81, the sawtooth lead, and reads back as the default electronic synth', () => {
  expect(score.programOf('sound.sawtooth')).toBe(81);
  expect(score.instrumentOf(81)).toBe('sound.electronic-synth');
});

test('an instrument with no program of its own writes its nearest and reads back as that one', () => {
  expect(score.programOf('sound.mandolin')).toBe(25);
  expect(score.instrumentOf(25)).toBe('sound.acoustic-guitar');
});

test('every one of the 128 programs plays one of our instruments', () => {
  const programs = Array.from({ length: 128 }, (_unused, program) => score.instrumentOf(program));

  expect(programs.every((instrument) => instrument.startsWith('sound.'))).toBe(true);
  expect(score.instrumentOf(19)).toBe('sound.harmonium');
});

test('a drum key no drum has plays as the kick, and an unknown drum writes the kick', () => {
  expect(score.drumOf(100)).toBe('drums.kick');
  expect(score.placeDrum('drums.unknown').midiKey).toBe(36);
});

test('in a notation file the drum at the place wins when the key is one of its keys', () => {
  expect(score.drumOfKeyAt(41, 'drums.tom')).toBe('drums.tom');
  expect(score.drumOfKeyAt(55, 'drums.clang')).toBe('drums.clang');
  expect(score.drumOfKeyAt(38, 'drums.tom')).toBe('drums.snare');
  expect([41, 55].map((key) => score.drumOf(key))).toEqual(['drums.floor-tom', 'drums.splash']);
});
