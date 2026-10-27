import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Score, ScorePart, WrittenNote } from '../../score/services';
import { writeMusicXml } from '../write-musicxml';

const C_MAJOR = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const TWO_FOUR = { beatsPerBar: 2, beatValue: makeFraction(1, 4) };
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
  return { title: '<Song>', tempo: 90, parts: [whole] };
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

test('a drum is an unpitched note on its staff line, in a part with a percussion clef and no key', () => {
  const drum = { ...head(1, 4), pitches: [], drums: [{ shortName: 'sn', step: 'C', octave: 5 }] };

  const text = writeMusicXml(scoreOf({ clef: 'percussion', measures: [{ notes: [drum] }] }));

  expect(text).toContain(
    '<unpitched><display-step>C</display-step><display-octave>5</display-octave></unpitched>',
  );
  expect(text).toContain('<clef><sign>percussion</sign></clef>');
  expect(text).not.toContain('<key>');
});

test('the title and part names are escaped as XML', () => {
  const text = writeMusicXml(scoreOf({ measures: [{ notes: [head(1, 4)] }] }));

  expect(text).toContain('<work-title>&lt;Song&gt;</work-title>');
  expect(text).toContain('<part-name>A &amp; B</part-name>');
});
