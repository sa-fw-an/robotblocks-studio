import { expect, test } from 'vitest';
import { findTune, tuneTool } from '../ai/tune-tool.ts';

const TUNE = 'X:1\nT:Happy\nM:4/4\nL:1/4\nK:C\nC D E F | G4 |';

test("the tune is found in the model's words, without code fences or other words", () => {
  expect(findTune(`Here you go!\n\`\`\`abc\n${TUNE}\n\`\`\``)).toBe(TUNE);
});

test('words with no X: line, or no K: line, hold no tune', () => {
  expect(findTune('Sorry, I can only make tunes.')).toBeUndefined();
  expect(findTune('X:1\nT:No key\nC D E F |')).toBeUndefined();
});

test('a found tune is replied as { abc }, and no tune as a bad answer', () => {
  expect(tuneTool.toReply(TUNE)).toEqual({ status: 200, body: { abc: TUNE } });
  expect(tuneTool.toReply('no tune')).toEqual({ status: 502, body: { error: 'bad-answer' } });
});

test('an empty wish is refused', () => {
  expect(tuneTool.toRequest({ wish: ' ' })).toBeUndefined();
  expect(tuneTool.toRequest({ wish: 'a happy tune' })?.messages).toEqual([
    { role: 'user', text: 'a happy tune' },
  ]);
});
