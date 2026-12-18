import { expect, test } from 'vitest';
import { STAFF_LINE_COLOR } from '../colors';
import { staffOffer } from '../staff-choices';

const find = (key: string) => `words for ${key}`;

test('the Grid menu offers every staff, under the staffs heading', () => {
  const offer = staffOffer(find);

  expect(offer.heading()).toBe('words for staffs');
  expect(offer.choices.map((choice) => choice.words())).toEqual([
    'words for show-staff.options.treble',
    'words for show-staff.options.grand',
    'words for show-staff.options.mezzo-soprano',
    'words for show-staff.options.alto',
    'words for show-staff.options.tenor',
    'words for show-staff.options.bass',
  ]);
});

test('a staff chosen from the Grid menu has five lines and no key signature', () => {
  const treble = staffOffer(find).choices[0];

  const grid = treble?.grid();

  expect(grid?.rows.filter((row) => row.color === STAFF_LINE_COLOR)).toHaveLength(5);
  expect(grid?.marks.some((mark) => mark.kind === 'text' && ['♯', '♭'].includes(mark.text))).toBe(
    false,
  );
});
