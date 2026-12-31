import type { Booking, HeadlessRender, Project, SentMessage } from '@rbs/plugin-api';
import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import type { StartingMusic } from '../../music/services';
import { readScore } from '../read-score';
import { writeDrum } from './drum-names';

const PROJECT: Project = { ...EMPTY_PROJECT, title: 'Song' };

// The music settings a project starts with when it changes none: 90, 4/4, C major, A4 at 440 Hz.
const MUSIC: StartingMusic = {
  tempo: 90,
  meter: { beatsPerBar: 4, beatValue: makeFraction(1, 4) },
  key: { tonic: 'C', mode: 'major' },
  a4: 440,
  instrument: 'sound.electronic-synth',
};

const GOOD_NOTE = {
  thread: 1,
  pitches: ['sol 4'],
  drums: [],
  start: 0,
  length: 0.5,
  wholeNotesPlayed: '0/1',
  noteValue: '1/4',
};

// The words for each pitch between two keys, as the score plugin's text gives them.
const ROUNDED_LINE = '{hz} Hz is written as {pitch}, {cents} cents away.';

const WORDS = { writeDrum, roundedLine: ROUNDED_LINE };

function renderOf(messages: SentMessage[]): HeadlessRender {
  return { bookings: [], messages, endReason: 'finished', endTime: 1 };
}

test('music messages with missing or wrong fields are skipped, and the good ones still make the score', () => {
  const render = renderOf([
    { name: 'run.threadStarted', data: 'not a thread' },
    { name: 'run.threadStarted', data: { stack: 's1', name: 'Song' } },
    { name: 'music.tempoChanged', data: { bpm: 'fast' } },
    { name: 'music.meterChanged', data: { thread: 1, beatsPerBar: '3', beatValue: '1/4' } },
    { name: 'music.notePlayed', data: { thread: 1 } },
    { name: 'music.notePlayed', data: 7 },
    { name: 'music.notePlayed', data: { ...GOOD_NOTE, thread: 2 } },
  ]);

  const score = readScore(PROJECT, render, MUSIC, WORDS);

  expect(score.tempo).toBe(90);
  expect(score.parts).toHaveLength(1);
  expect(score.parts[0]?.name).toBe('Song');
  expect(score.parts[0]?.meter.beatsPerBar).toBe(4);
});

function noteAt(wholeNotesPlayed: string, noteValue = '1/4'): SentMessage {
  return {
    name: 'music.notePlayed',
    data: { ...GOOD_NOTE, start: 0, wholeNotesPlayed, noteValue },
  };
}

const STARTED = { name: 'run.threadStarted', data: { stack: 's1', name: '' } };

test("the key, meter and tempo set before the first note are the part's start, not a change", () => {
  const score = readScore(
    PROJECT,
    renderOf([
      STARTED,
      { name: 'music.keyChanged', data: { thread: 1, key: 'Eb', mode: 'major' } },
      { name: 'music.keyChanged', data: { thread: 1, key: 'G', mode: 'major' } },
      { name: 'music.meterChanged', data: { thread: 1, beatsPerBar: 3, beatValue: '1/4' } },
      noteAt('0'),
    ]),
    MUSIC,
    WORDS,
  );
  const part = score.parts[0];

  expect(part?.key.fifths).toBe(1);
  expect(part?.meter.beatsPerBar).toBe(3);
  expect(part?.measures[0]?.notes[0]?.change).toBeUndefined();
});

test('a key, meter or tempo change between notes goes on the next note', () => {
  const score = readScore(
    PROJECT,
    renderOf([
      STARTED,
      noteAt('0'),
      { name: 'music.keyChanged', data: { thread: 1, key: 'D', mode: 'major' } },
      { name: 'music.tempoChanged', data: { thread: 1, bpm: 120, isMaster: false } },
      noteAt('1/4'),
    ]),
    MUSIC,
    WORDS,
  );

  expect(score.parts[0]?.measures[0]?.notes[1]?.change).toMatchObject({
    key: { fifths: 2 },
    tempo: 120,
  });
});

test('after a change to a flat key, a pitch known by its hertz is written with a flat, in the notes and the rounded list', () => {
  const quarterTone = {
    name: 'music.notePlayed',
    data: { ...GOOD_NOTE, wholeNotesPlayed: '1/4', pitches: ['315 Hz'], hz: [315] },
  };
  const score = readScore(
    PROJECT,
    renderOf([
      STARTED,
      noteAt('0'),
      { name: 'music.keyChanged', data: { thread: 1, key: 'Eb', mode: 'major' } },
      quarterTone,
    ]),
    MUSIC,
    WORDS,
  );

  expect(score.parts[0]?.measures[0]?.notes[1]?.pitches).toEqual([
    { step: 'E', alter: -1, octave: 4 },
  ]);
  expect(score.rounded[0]).toContain('E♭4');
});

test('a change to what the part already has is not written', () => {
  const score = readScore(
    PROJECT,
    renderOf([
      STARTED,
      noteAt('0'),
      { name: 'music.keyChanged', data: { thread: 1, key: 'C', mode: 'major' } },
      { name: 'music.tempoChanged', data: { thread: 1, bpm: 90, isMaster: false } },
      noteAt('1/4'),
    ]),
    MUSIC,
    WORDS,
  );

  expect(score.parts[0]?.measures[0]?.notes[1]?.change).toBeUndefined();
});

test('a meter change starts a new bar, even after a bar that is not full', () => {
  const score = readScore(
    PROJECT,
    renderOf([
      STARTED,
      noteAt('0'),
      { name: 'music.meterChanged', data: { thread: 1, beatsPerBar: 3, beatValue: '1/4' } },
      noteAt('1/4', '3/4'),
    ]),
    MUSIC,
    WORDS,
  );
  const measures = score.parts[0]?.measures ?? [];

  expect(measures.map((measure) => measure.notes.length)).toEqual([1, 1]);
  expect(measures[1]?.notes[0]?.change?.meter?.beatsPerBar).toBe(3);
});

test('a note with a length in seconds only is left out, and a change before it waits for the next note', () => {
  const score = readScore(
    PROJECT,
    renderOf([
      STARTED,
      noteAt('0'),
      { name: 'music.keyChanged', data: { thread: 1, key: 'D', mode: 'major' } },
      noteAt('1/4', '0/1'),
      noteAt('1/4'),
    ]),
    MUSIC,
    WORDS,
  );
  const notes = score.parts[0]?.measures[0]?.notes ?? [];

  expect(notes).toHaveLength(2);
  expect(notes[1]?.change?.key?.fifths).toBe(2);
});

test('a thread that played only notes with a length in seconds gives no part', () => {
  const score = readScore(PROJECT, renderOf([STARTED, noteAt('0', '0/1')]), MUSIC, WORDS);

  expect(score.parts).toEqual([]);
});

// A quarter note that lasts half a second, so a whole note lasts two.
function timedNote(thread: number, start: number, wholeNotesPlayed: string): SentMessage {
  const data = { ...GOOD_NOTE, thread, start, length: 0.5, wholeNotesPlayed };
  return { name: 'music.notePlayed', data, runTime: start };
}

test('a stack that starts after a bar of the first one rests a bar before its first note', () => {
  const score = readScore(
    PROJECT,
    renderOf([
      { ...STARTED, runTime: 0 },
      timedNote(1, 0, '0'),
      timedNote(1, 1.5, '3/4'),
      { ...STARTED, runTime: 2 },
      timedNote(2, 2, '0'),
    ]),
    MUSIC,
    WORDS,
  );
  const answer = score.parts[1]?.measures ?? [];

  expect(answer.map((measure) => measure.notes[0]?.isWholeBarRest)).toEqual([true, undefined]);
  expect(answer[1]?.notes[0]?.pitches).toHaveLength(1);
});

test('when the first stack plays only later, as on a click, its music still starts at bar 1', () => {
  const score = readScore(
    PROJECT,
    renderOf([{ ...STARTED, runTime: 9 }, timedNote(1, 9, '0')]),
    MUSIC,
    WORDS,
  );

  expect(score.parts[0]?.measures[0]?.notes[0]?.pitches).toHaveLength(1);
});

function drumsAt(wholeNotesPlayed: string, drums: string[]): SentMessage {
  return { name: 'music.notePlayed', data: { ...GOOD_NOTE, pitches: [], drums, wholeNotesPlayed } };
}

test('kit sounds go on the drum kit staff and every other sound on the percussion line', () => {
  const score = readScore(
    PROJECT,
    renderOf([
      STARTED,
      drumsAt('0', ['drums.snare', 'drums.triangle-bell']),
      drumsAt('1/4', ['drums.dog']),
    ]),
    MUSIC,
    WORDS,
  );
  const instruments = (index: number) =>
    score.parts[index]?.measures[0]?.notes.map((note) => note.drums.map((drum) => drum.instrument));

  expect(score.parts.map((part) => part.clef)).toEqual(['percussion', 'percussion-line']);
  expect(instruments(0)).toEqual([['drums.snare'], []]);
  expect(instruments(1)).toEqual([['drums.triangle-bell'], ['drums.dog']]);
});

test('a percussion line names its sound on the first note and where the sound changes, past a rest too', () => {
  const [gong, dog] = [['drums.gong'], ['drums.dog']];
  const hits = [drumsAt('0', gong), drumsAt('1/2', gong), drumsAt('3/4', [...dog, ...gong])];

  const score = readScore(PROJECT, renderOf([STARTED, ...hits]), MUSIC, WORDS);

  const notes = score.parts[0]?.measures[0]?.notes ?? [];
  expect(notes.map((note) => note.soundNames)).toEqual([
    ['gong'],
    undefined,
    undefined,
    ['dog', 'gong'],
  ]);
});

test('a drum carries its name from the drums plugin, for the exporters and the Live score', () => {
  const score = readScore(PROJECT, renderOf([STARTED, drumsAt('0', ['drums.gong'])]), MUSIC, WORDS);

  expect(score.parts[0]?.measures[0]?.notes[0]?.drums[0]?.name).toBe('gong');
});

test("each pitch is spelled from the message's hertz, even when a tie held it and booked no sound", () => {
  const chord: SentMessage = {
    name: 'music.notePlayed',
    data: { ...GOOD_NOTE, pitches: ['sol 4', 'do 5'], hz: [392, 523.25] },
  };
  const doOnly: Booking = {
    name: 'sound.note',
    runTime: 0,
    data: { channel: '1/piano', instrument: 'piano', hz: 523.25, at: 0, length: 1, volume: 50 },
  };
  const render = { ...renderOf([STARTED, chord]), bookings: [doOnly] };

  const score = readScore(PROJECT, render, MUSIC, WORDS);

  expect(score.parts[0]?.measures[0]?.notes[0]?.pitches).toEqual([
    { step: 'G', alter: 0, octave: 4 },
    { step: 'C', alter: 0, octave: 5 },
  ]);
});

// A 1/4 chord at this place in whole notes, with the hertz a tie held on from the chord before.
function chordAt(wholeNotesPlayed: string, pitches: string[], hz: number[], heldHz: number[]) {
  return {
    name: 'music.notePlayed',
    data: { ...GOOD_NOTE, wholeNotesPlayed, pitches, hz, heldHz },
  };
}

test('a pitch two chords share is tied on its own, and the other pitches are not', () => {
  const render = renderOf([
    STARTED,
    chordAt('0', ['sol 4', 'mi 4'], [392, 329.63], []),
    chordAt('1/4', ['sol 4', 'do 4'], [392, 261.63], [392]),
  ]);

  const notes = readScore(PROJECT, render, MUSIC, WORDS).parts[0]?.measures[0]?.notes;

  expect(notes?.[0]).toMatchObject({ isTiedToNext: false, tiedPitches: [0] });
  expect(notes?.[1]?.tiedPitches).toBeUndefined();
});

test('a single pitch the next chord holds on ties its whole note', () => {
  const render = renderOf([
    STARTED,
    chordAt('0', ['sol 4'], [392], []),
    chordAt('1/4', ['sol 4', 'do 4'], [392, 261.63], [392]),
  ]);

  const notes = readScore(PROJECT, render, MUSIC, WORDS).parts[0]?.measures[0]?.notes;

  expect(notes?.map((note) => note.isTiedToNext)).toEqual([true, false]);
  expect(notes?.[0]?.tiedPitches).toBeUndefined();
});
