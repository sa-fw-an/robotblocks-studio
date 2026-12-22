import { expect, test } from 'vitest';
import { INK_COLOR, PICTURE_EDGE_COLOR } from '../colors';
import { noteMarkPicture } from '../note-mark-picture';
import { turtlePicture } from '../turtle-picture';

test.each([
  ['turtle', turtlePicture(0)],
  ['note mark', noteMarkPicture(0)],
])(
  'the %s has a light edge behind its dark outline, so a dark stage shows it',
  (_name, picture) => {
    const svg = decodeURIComponent(picture);

    expect(svg).toContain(PICTURE_EDGE_COLOR);
    expect(svg.indexOf(PICTURE_EDGE_COLOR)).toBeLessThan(svg.indexOf(INK_COLOR));
  },
);
