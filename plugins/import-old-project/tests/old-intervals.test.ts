import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

// The old interval, volume and timbre blocks, each becoming ours acting as the old block does while running.

test('the old chord block plays its named chord, as our chord block with that chord', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['chordinterval', {}], 0, 0, [0, 2, null, 3]],
    [2, ['chordname', { value: 'dominant 7th' }], 0, 0, [1]],
    [3, ['hidden', {}], 0, 0, [1, null]],
  ];

  const { project } = await openAsProject('chord.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'music.chord', slots: { chord: 'dominant-seventh' } });
});

test('an old chord name the old app does not know plays its default chord, major', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['arpeggio', {}], 0, 0, [0, 2, null, null]],
    [2, ['chordname', { value: 'custom' }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('arpeggio.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'music.arpeggio', slots: { chord: 'major' } });
});

test('the old custom chord becomes a define chord just before the block that plays it', async () => {
  const customChord = [
    [0, 0],
    ['-', '-'],
    [2, 1],
  ];
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['arpeggio', {}], 0, 0, [0, 2, null, 3]],
    [2, ['chordname', { value: 'custom', customChord }], 0, 0, [1]],
    [3, ['chordinterval', {}], 0, 0, [1, 4, null, null]],
    [4, ['chordname', { value: 'minor' }], 0, 0, [3]],
  ];

  const { project } = await openAsProject('custom-chord.tb', JSON.stringify(blocks));

  expect(project.blocks).toMatchObject({
    b0: { inside: { do: 'b1d' } },
    b1d: {
      name: 'music.define-chord',
      slots: { name: 'custom' },
      inside: { do: 'b1s0' },
      next: 'b1',
    },
    b1s0: { name: 'music.chord-note', slots: { steps: 0, semitones: 0 }, next: 'b1s1' },
    b1s1: { name: 'music.rest', next: 'b1s2' },
    b1s2: { name: 'music.chord-note', slots: { steps: 2, semitones: 1 } },
    b1: { name: 'music.arpeggio', slots: { chord: 'custom' }, next: 'b3' },
  });
});

test('the old weighted partials holder becomes ours, with its partials and notes inside', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['harmonic', {}], 0, 0, [0, 2, null]],
    [2, ['partial', {}], 0, 0, [1, 3, null]],
    [3, ['number', { value: 0.2 }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('partials.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'timbre.weighted-partials', inside: { do: 'b2' } });
  expect(project.blocks.b2).toEqual({ name: 'timbre.partial', slots: { weight: 0.2 } });
});

test('doubly before an augmented interval adds a semitone, as the old block does', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['semitoneinterval', {}], 0, 0, [0, 2, null, null]],
    [2, ['doubly', {}], 0, 0, [1, 3]],
    [3, ['intervalname', { value: 'augmented 4' }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('doubly.tb', JSON.stringify(blocks));

  expect(project.blocks.b2).toEqual({
    name: 'logic.plus',
    slots: { left: { block: 'b3' }, right: 1 },
  });
  expect(project.blocks.b3).toEqual({
    name: 'music.interval-name',
    slots: { interval: 'augmented-4' },
  });
});

test('doubly before a number doubles it, as our doubly does', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['interval', {}], 0, 0, [0, 2, null, null]],
    [2, ['doubly', {}], 0, 0, [1, 3]],
    [3, ['number', { value: 3 }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('doubly-number.tb', JSON.stringify(blocks));

  expect(project.blocks.b2).toEqual({ name: 'music.doubly', slots: { interval: 3 } });
});

test('an interval name in the old ratio interval plays its pure ratio, 3/2 for a perfect 5', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['ratiointerval', {}], 0, 0, [0, 2, null, null]],
    [2, ['intervalname', { value: 'perfect 5' }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('ratio.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'music.ratio-interval', slots: { ratio: 1.5 } });
  expect(project.blocks.b2).toBeUndefined();
});

test('the old invert takes its pitch from a name and an octave, then its style', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['invert1', {}], 0, 0, [0, 2, 3, 4, null, 5]],
    [2, ['solfege', { value: 'sol' }], 0, 0, [1]],
    [3, ['number', { value: 4 }], 0, 0, [1]],
    [4, ['invertmode', { value: 'odd' }], 0, 0, [1]],
    [5, ['hidden', {}], 0, 0, [1, null]],
  ];

  const { project } = await openAsProject('invert.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'music.invert',
    slots: { pitch: { name: 'sol', octave: 4 }, style: 'odd' },
  });
});

test('the old measure block measures from the first pitch inside it to the last', async () => {
  const blocks = [
    [0, ['print', {}], 0, 0, [null, 1, null]],
    [1, ['measureintervalsemitones', {}], 0, 0, [0, 2]],
    [2, ['pitch', {}], 0, 0, [1, 3, 4, 5]],
    [3, ['solfege', { value: 'sol' }], 0, 0, [2]],
    [4, ['number', { value: 4 }], 0, 0, [2]],
    [5, ['pitch', {}], 0, 0, [2, 6, 7, null]],
    [6, ['solfege', { value: 'do' }], 0, 0, [5]],
    [7, ['number', { value: 5 }], 0, 0, [5]],
  ];

  const { project } = await openAsProject('measure.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'music.measure-semitones',
    slots: { from: { name: 'sol', octave: 4 }, to: { name: 'do', octave: 5 } },
  });
  expect(project.blocks.b2).toBeUndefined();
});

test('an old measure block around anything but typed pitches stays a placeholder', async () => {
  const blocks = [
    [0, ['print', {}], 0, 0, [null, 1, null]],
    [1, ['measureintervalscalar', {}], 0, 0, [0, 2]],
    [2, ['forward', {}], 0, 0, [1, 3, null]],
    [3, ['number', { value: 10 }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('measure-other.tb', JSON.stringify(blocks));

  expect(project.blocks.b1?.name).toBe('old-app.measureintervalscalar');
  expect(project.blocks.b1?.inside).toEqual({ mouth1: 'b2' });
});

test('the old set relative volume makes the notes inside louder by a percent, as our accent does', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['articulation', {}], 0, 0, [0, 2, null, 3]],
    [2, ['number', { value: 25 }], 0, 0, [1]],
    [3, ['hidden', {}], 0, 0, [1, null]],
  ];

  const { project } = await openAsProject('articulation.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'music.accent', slots: { change: 25 } });
});

test('the old set drum volume keeps its drum, read as our kit name', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['setdrumvolume', {}], 0, 0, [0, 2, 3, null]],
    [2, ['drumname', { value: 'snare drum' }], 0, 0, [1]],
    [3, ['number', { value: 80 }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('drum-volume.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'drums.set-drum-volume',
    slots: { drum: 'snare', volume: 80 },
  });
});

test('the old glide keeps its note value exact, 1/16', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['glide', {}], 0, 0, [0, 2, null, null]],
    [2, ['divide', {}], 0, 0, [1, 3, 4]],
    [3, ['number', { value: 1 }], 0, 0, [2]],
    [4, ['number', { value: 16 }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('glide.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'music.glide', slots: { length: '1/16' } });
});

test('the old timbre parts keep their arguments in order, with the filter type as our id', async () => {
  const blocks = [
    [0, ['timbre', {}], 0, 0, [null, 1, 2, null]],
    [1, ['text', { value: 'bright' }], 0, 0, [0]],
    [2, ['filter', {}], 0, 0, [0, 3, 4, 5, 6]],
    [3, ['filtertype', { value: 'lowpass' }], 0, 0, [2]],
    [4, ['number', { value: -24 }], 0, 0, [2]],
    [5, ['number', { value: 440 }], 0, 0, [2]],
    [6, ['duosynth', {}], 0, 0, [2, 7, 8, null]],
    [7, ['number', { value: 10 }], 0, 0, [6]],
    [8, ['number', { value: 5 }], 0, 0, [6]],
  ];

  const { project } = await openAsProject('timbre.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({
    name: 'timbre.timbre',
    slots: { name: 'bright' },
    inside: { do: 'b2' },
  });
  expect(project.blocks.b2).toEqual({
    name: 'timbre.filter',
    slots: { type: 'lowpass', rolloff: -24, frequency: 440 },
    next: 'b6',
  });
  expect(project.blocks.b6).toEqual({
    name: 'timbre.duo-synth',
    slots: { rate: 10, intensity: 5 },
  });
});

test.each([
  ['currentmeter', 'music.current-meter'],
  ['consonantstepsizeup', 'music.consonant-step-up'],
  ['consonantstepsizedown', 'music.consonant-step-down'],
  ['intervalnumber', 'music.interval-number'],
  ['temperamentlength', 'music.temperament-length'],
  ['slurfactor', 'music.slur-factor'],
  ['staccatofactor', 'music.staccato-factor'],
])('the old %s value opens as our %s', async (oldName, ourName) => {
  const blocks = [
    [0, ['print', {}], 0, 0, [null, 1, null]],
    [1, [oldName, {}], 0, 0, [0]],
  ];

  const { project } = await openAsProject('value.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: ourName });
});

test('the old turtle pitch, notes played and note value blocks read the named turtle', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['print', {}], 0, 0, [0, 2, null]],
    [2, ['turtlepitch', {}], 0, 0, [1, 3]],
    [3, ['text', { value: 'Yertle' }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('turtle-pitch.tb', JSON.stringify(blocks));

  expect(project.blocks.b2).toEqual({ name: 'ensemble.thread-pitch', slots: { name: 'Yertle' } });
});

test('the old set font, xor and debugger blocks keep their arguments', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['setfont', {}], 0, 0, [0, 2, 3]],
    [2, ['text', { value: 'serif' }], 0, 0, [1]],
    [3, ['debugger', {}], 0, 0, [1, 4]],
    [4, ['if', {}], 0, 0, [3, 5, null, null]],
    [5, ['xor', {}], 0, 0, [4, 6, 7]],
    [6, ['boolean', { value: true }], 0, 0, [5]],
    [7, ['boolean', { value: false }], 0, 0, [5]],
  ];

  const { project } = await openAsProject('font.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'turtle.set-font',
    slots: { font: 'serif' },
    next: 'b3',
  });
  expect(project.blocks.b3).toEqual({ name: 'logic.breakpoint', next: 'b4' });
  expect(project.blocks.b5).toEqual({ name: 'logic.xor', slots: { left: true, right: false } });
});

test('the old load dictionary puts the text of the file it kept into our set dictionary', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['loadDict', {}], 0, 0, [0, 2, 3, null]],
    [2, ['text', { value: 'scores' }], 0, 0, [1]],
    [3, ['loadFile', { value: ['scores.json', '{"ann": 3}'] }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('load-dict.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'data.set-dictionary',
    slots: { name: 'scores', dictionary: '{"ann": 3}' },
  });
});
