// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { LOGO_SIZE, makeTitle, titleUnit } from '../film/title';

test('on a wide screen the title is sized by the height of the view alone', () => {
  expect(titleUnit(7, 16, 10)).toBe(titleUnit(7, 30, 10));
});

test('on a tall phone screen the title shrinks so it fits across', () => {
  const unit = titleUnit(7, 4.6, 10);

  expect(unit * 7).toBeLessThan(2 * 4.6);
  expect(unit).toBeLessThan(titleUnit(7, 30, 10));
});

test('the title is just its letters, with room for the logo at their left', async () => {
  const title = await makeTitle(['Robot', 'Studio']);

  expect(title.group.children).toHaveLength(title.letters.length);
  expect(title.letters.every((item) => item.home.x > LOGO_SIZE)).toBe(true);
});
