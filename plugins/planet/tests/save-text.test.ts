import { expect, test } from 'vitest';
import { saveToText, textToSave } from '../save-text';

test('a save comes back from its text, and text that is not a save gives nothing', () => {
  const save = Uint8Array.from([0, 1, 254, 255]);

  expect(textToSave(saveToText(save))).toEqual(save);
  expect(textToSave('')).toBeUndefined();
  expect(textToSave('not a save!')).toBeUndefined();
});
