// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { makeTitle, titleUnit } from '../film/title';
import { ICON_SIZE } from '../film/title-icon';

test('on a wide screen the title is sized by the height of the view alone', () => {
  expect(titleUnit(7, 16, 10)).toBe(titleUnit(7, 30, 10));
});

test('on a tall phone screen the title shrinks so it fits across', () => {
  const unit = titleUnit(7, 4.6, 10);

  expect(unit * 7).toBeLessThan(2 * 4.6);
  expect(unit).toBeLessThan(titleUnit(7, 30, 10));
});

test('the title is just the icon and its letters, with the icon beside the words', async () => {
  const title = await makeTitle(['Robot', 'Studio']);

  expect(title.group.children).toHaveLength(1 + title.letters.length);
  const iconRight = title.icon.icon.position.x + ICON_SIZE;
  expect(title.letters.every((item) => item.home.x > iconRight)).toBe(true);
});
