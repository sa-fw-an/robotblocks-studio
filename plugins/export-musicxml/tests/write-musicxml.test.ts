import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Score, ScoreDrum, ScorePart, WrittenNote } from '../../score/services';
import { writeMusicXml } from '../write-musicxml';

const C_MAJOR = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const TWO_FOUR = { beatsPerBar: 2, beatValue: makeFraction(1, 4), top: 2, bottom: 4 };
const C4 = { step: 'C', alter: 0, octave: 4 };

function head(top: number, bottom: number, extra: Partial<WrittenNote> = {}): WrittenNote {
  const value = makeFraction(top, bottom);
  return { pitches: [C4], drums: [], value, dots: 0, length: value, isTiedToNext: false, ...extra };
}

function scoreOf(part: Partial<ScorePart>): Score {
  const whole: ScorePart = {
    name: 'A & B',
    clef: 'treble',
    key: C_MAJOR,
    meter: TWO_FOUR,
    measures: [],
    ...part,
  };
  return { title: '<Song>', tempo: 90, parts: [whole], rounded: [] };
}

test('a triplet eighth lasts 1 of the 3 divisions of a quarter note and carries its time modification', () => {
  const triplet = head(1, 8, {
    length: makeFraction(1, 12),
    tuplet: { actual: 3, normal: 2, place: 'first' },
  });

  const text = writeMusicXml(scoreOf({ measures: [{ notes: [triplet, head(1, 4)] }] }));

  expect(text).toContain('<divisions>3</divisions>');
  expect(text).toContain(
    '<duration>1</duration><voice>1</voice><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><notations><tuplet type="start"/></notations>',
  );
});

test('a chord starts its tuplet once, not once for each pitch', () => {
  const chord = head(1, 8, {
    pitches: [C4, { ...C4, step: 'E' }, { ...C4, step: 'G' }],
    length: makeFraction(1, 12),
    tuplet: { actual: 3, normal: 2, place: 'first' },
  });

  const text = writeMusicXml(scoreOf({ measures: [{ notes: [chord] }] }));

  expect(text.match(/<tuplet type="start"\/>/g)).toHaveLength(1);
});

test('the shortest notes MusicXML names keep their own type', () => {
  const notes = [head(1, 512), head(1, 1024)];

  const text = writeMusicXml(scoreOf({ measures: [{ notes }] }));

  expect(text).toContain('<type>512th</type>');
  expect(text).toContain('<type>1024th</type>');
});

test('a tie across a bar line starts on one note and stops on the next', () => {
  const bars = [{ notes: [head(1, 2, { isTiedToNext: true })] }, { notes: [head(1, 4)] }];

  const text = writeMusicXml(scoreOf({ measures: bars }));

  expect(text).toContain(
    '<tie type="start"/><voice>1</voice><type>half</type><notations><tied type="start"/></notations>',
  );
  expect(text).toContain(
    '<tie type="stop"/><voice>1</voice><type>quarter</type><notations><tied type="stop"/></notations>',
  );
  expect(text).toContain('<measure number="2">');
});

test('a pitch two chords share is tied in the MusicXML file and the others are not', () => {
  const E4 = { step: 'E', alter: 0, octave: 4 };
  const G4 = { step: 'G', alter: 0, octave: 4 };
  const notes = [
    head(1, 4, { pitches: [C4, E4], tiedPitches: [0] }),
    head(1, 4, { pitches: [C4, G4] }),
  ];

  const text = writeMusicXml(scoreOf({ measures: [{ notes }] }));

  const quarter = '<voice>1</voice><type>quarter</type>';
  const notesOf = (step: string) => text.split('<note>').filter((note) => note.includes(step));
  expect(notesOf('<step>C</step>')).toEqual([
    expect.stringContaining(`<tie type="start"/>${quarter}<notations><tied type="start"/>`),
    expect.stringContaining(`<tie type="stop"/>${quarter}<notations><tied type="stop"/>`),
  ]);
  expect([...notesOf('<step>E</step>'), ...notesOf('<step>G</step>')].join('')).not.toContain(
    'tie',
  );
});

const SNARE: ScoreDrum = {
  instrument: 'drums.snare',
  name: 'snare drum',
  lilypondName: 'snare',
  step: 'C',
  octave: 5,
  head: 'normal',
  staff: 'kit',
  midiKey: 38,
};
const HI_HAT: ScoreDrum = {
  ...SNARE,
  instrument: 'drums.hi-hat',
  name: 'hi hat',
  head: 'x',
  midiKey: 42,
};
const GONG: ScoreDrum = { ...SNARE, instrument: 'drums.gong', name: 'gong', staff: 'line' };
const DOG: ScoreDrum = { ...GONG, instrument: 'drums.dog', name: 'dog' };

function hit(drums: ScoreDrum[]): WrittenNote {
  return { ...head(1, 4), pitches: [], drums };
}

test('a drum is an unpitched note on its staff line, in a part with a percussion clef and no key', () => {
  const text = writeMusicXml(
    scoreOf({ clef: 'percussion', measures: [{ notes: [hit([SNARE])] }] }),
  );

  expect(text).toContain(
    '<unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>',
  );
  expect(text).toContain('<clef><sign>percussion</sign></clef>');
  expect(text).not.toContain('<key>');
});

test('each drum is a named instrument of its part, and a hi-hat has an x note head', () => {
  const measures = [{ notes: [hit([SNARE, HI_HAT])] }];

  const text = writeMusicXml(scoreOf({ clef: 'percussion', measures }));

  expect(text).toContain(
    '<score-instrument id="P1-I1"><instrument-name>snare drum</instrument-name></score-instrument><score-instrument id="P1-I2"><instrument-name>hi hat</instrument-name></score-instrument>',
  );
  expect(text).toContain(
    '<instrument id="P1-I2"/><voice>1</voice><type>quarter</type><notehead>x</notehead>',
  );
});

test('each drum plays on channel 10 as its General MIDI drum key, counted from 1', () => {
  const measures = [{ notes: [hit([SNARE, HI_HAT])] }];

  const text = writeMusicXml(scoreOf({ clef: 'percussion', measures }));

  expect(text).toContain(
    '</score-instrument><midi-instrument id="P1-I1"><midi-channel>10</midi-channel><midi-unpitched>39</midi-unpitched></midi-instrument><midi-instrument id="P1-I2"><midi-channel>10</midi-channel><midi-unpitched>43</midi-unpitched></midi-instrument></score-part>',
  );
});

test('a percussion line has one staff line and names its sound where the sound changes', () => {
  const named = { ...hit([GONG, DOG]), soundNames: ['gong', 'dog'] };
  const measures = [{ notes: [named, hit([GONG])] }];

  const text = writeMusicXml(scoreOf({ clef: 'percussion-line', measures }));

  expect(text).toContain('<staff-details><staff-lines>1</staff-lines></staff-details>');
  expect(text.match(/<words font-size="small">[^<]+/g)).toEqual([
    '<words font-size="small">gong + dog',
  ]);
});

test('a whole-bar rest is a measure rest as long as the bar', () => {
  const barRest = head(1, 1, { pitches: [], length: makeFraction(1, 2), isWholeBarRest: true });

  const text = writeMusicXml(scoreOf({ measures: [{ notes: [barRest] }] }));

  expect(text).toContain('<note><rest measure="yes"/><duration>2</duration>');
});

test('a part with a note above octave 9 is written an octave lower and sounds an octave higher', () => {
  const notes = [head(1, 4), head(1, 4, { pitches: [{ ...C4, octave: 10 }] })];

  const text = writeMusicXml(scoreOf({ measures: [{ notes }] }));

  expect(text.match(/<octave>\d+<\/octave>/g)).toEqual([
    '<octave>3</octave>',
    '<octave>9</octave>',
  ]);
  expect(text).toContain(
    '<transpose><chromatic>0</chromatic><octave-change>1</octave-change></transpose></attributes>',
  );
});

test('a part with a note below octave 0 is written an octave higher and sounds an octave lower', () => {
  const notes = [head(1, 4, { pitches: [{ ...C4, octave: -1 }] })];

  const text = writeMusicXml(scoreOf({ measures: [{ notes }] }));

  expect(text).toContain('<octave>0</octave>');
  expect(text).toContain('<octave-change>-1</octave-change>');
});

test('the title and part names are escaped as XML', () => {
  const text = writeMusicXml(scoreOf({ measures: [{ notes: [head(1, 4)] }] }));

  expect(text).toContain('<work-title>&lt;Song&gt;</work-title>');
  expect(text).toContain('<part-name>A &amp; B</part-name>');
});

test('signs an XML file may not hold are left out of its words', () => {
  const lyrics = [{ verse: 1, text: 'la\u000B', syllable: 'single' }] as const;

  const text = writeMusicXml(
    scoreOf({ name: 'Flu\u0000te', measures: [{ notes: [head(1, 4, { lyrics: [...lyrics] })] }] }),
  );

  expect(text).toContain('<part-name>Flute</part-name>');
  expect(text).toContain('<text>la</text>');
});
