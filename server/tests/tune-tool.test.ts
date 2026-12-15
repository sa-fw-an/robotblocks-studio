import { expect, test } from 'vitest';
import { findTune, tuneTool } from '../ai/tune-tool.ts';

const TUNE = 'X:1\nT:Happy\nM:4/4\nL:1/4\nK:C\nC D E F | G4 |';

test("the tune is found in the model's words, without code fences or other words", () => {
  expect(findTune(`Here you go!\n\`\`\`abc\n${TUNE}\n\`\`\``)).toEqual({ abc: TUNE });
});

test('words with no X: line, or no K: line, hold no tune', () => {
  expect(findTune('Sorry, I can only make tunes.')).toHaveProperty('problem');
  expect(findTune('X:1\nT:No key\nC D E F |')).toHaveProperty('problem');
});

test('a tune the app cannot read is a problem to send back: a bad meter, # sharps, b flats, no notes', () => {
  expect(findTune('X:1\nM: 4\nK:C\nC D E F |')).toHaveProperty('problem');
  expect(findTune('X:1\nM:4/4\nK:C\nE-F# G2 |')).toHaveProperty('problem');
  expect(findTune('X:1\nM:4/4\nK:F\nF G A Bb | c4 |')).toHaveProperty('problem');
  expect(findTune('X:1\nM:4/4\nK:C\n| z4 |')).toHaveProperty('problem');
  expect(findTune('X:1\nM:4/4\nK:C\nC D E F | Hello there |')).toHaveProperty('problem');
});

test('a tune with a cut-time meter, accidentals, chords of marks and annotations is fine', () => {
  const tune = 'X:1\nM:C|\nL:1/8\nK:D\n"D" !p! ^F2 _B,2 =c>d {g}e2 | [K:G] (3GAB g4 :|';

  expect(findTune(tune)).toEqual({ abc: tune });
});

test('a found tune is replied as { abc }, and a broken one as a problem to fix', () => {
  expect(tuneTool.toReply(TUNE)).toEqual({ status: 200, body: { abc: TUNE } });
  expect(tuneTool.toReply('no tune')).toHaveProperty('problem');
});

test('an empty wish is refused', () => {
  expect(tuneTool.toRequest({ wish: ' ' })).toBeUndefined();
  expect(tuneTool.toRequest({ wish: 'a happy tune' })?.messages).toEqual([
    { role: 'user', text: 'a happy tune' },
  ]);
});

test("a wish as long as the app's question box allows, 500 characters, is taken", () => {
  expect(tuneTool.toRequest({ wish: 'a'.repeat(500) })).toBeDefined();
  expect(tuneTool.toRequest({ wish: 'a'.repeat(501) })).toBeUndefined();
});
