// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { makeFraction } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import type { ScoreKey, WrittenNote } from '../../score/services';
import { Rest } from '../tools/rest-figures';
import { planWrittenStaff } from '../written-staff-plan';

afterEach(cleanup);

const C_MAJOR: ScoreKey = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const SIX_FOUR = { beatsPerBar: 6, beatValue: makeFraction(1, 4), top: 6, bottom: 4 };

function drawnRest(rest: WrittenNote) {
  const measures = [{ notes: [rest] }];
  const part = { name: '', clef: 'treble' as const, key: C_MAJOR, meter: SIX_FOUR, measures };
  const plan = planWrittenStaff(part, 'pitch', 90);
  const [planned] = plan.notes;
  if (planned === undefined) throw new Error('The plan has no rest');
  return render(
    <svg>
      <Rest note={planned} plan={plan} />
    </svg>,
  ).container;
}

test('a dotted half rest, a beat of 6/4, is drawn with its dot', () => {
  const rest = { pitches: [], drums: [], isTiedToNext: false, dots: 1 };

  const drawn = drawnRest({ ...rest, value: makeFraction(1, 2), length: makeFraction(3, 4) });

  expect(drawn.querySelectorAll('rect.live-score-rest')).toHaveLength(1);
  expect(drawn.querySelectorAll('circle.live-score-rest')).toHaveLength(1);
});
