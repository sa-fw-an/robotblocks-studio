import { expect, test } from 'vitest';
import { findTune, tuneTool } from '../ai/tune-tool.ts';

const TUNE = 'X:1\nT:Happy\nM:4/4\nL:1/4\nK:C\nC D E F | G4 |';

test("the tune is found in the model's words, without code fences, with the words before it", () => {
  expect(findTune(`Here you go!\n\`\`\`abc\n${TUNE}\n\`\`\``)).toEqual({
    abc: TUNE,
    answer: 'Here you go!',
  });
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

  expect(findTune(tune)).toEqual({ abc: tune, answer: '' });
});

test('a found tune is replied as { abc, answer }, and a broken one as a problem to fix', () => {
  expect(tuneTool.toReply(`A happy one.\n${TUNE}`, undefined)).toEqual({
    status: 200,
    body: { abc: TUNE, answer: 'A happy one.' },
  });
  expect(tuneTool.toReply('no tune', undefined)).toHaveProperty('problem');
});

test('the chat goes to the model, the learner as the user and the AI as the model', () => {
  const messages = [
    { role: 'learner', text: 'a happy tune' },
    { role: 'ai', text: TUNE },
    { role: 'learner', text: 'slower' },
  ];

  expect(tuneTool.toRequest({ messages })?.messages).toEqual([
    { role: 'user', text: 'a happy tune' },
    { role: 'assistant', text: TUNE },
    { role: 'user', text: 'slower' },
  ]);
});

test('an empty chat, a blank wish, or a wish longer than the box takes is refused', () => {
  expect(tuneTool.toRequest({ messages: [] })).toBeUndefined();
  expect(tuneTool.toRequest({ messages: [{ role: 'learner', text: ' ' }] })).toBeUndefined();
  expect(
    tuneTool.toRequest({ messages: [{ role: 'learner', text: 'a'.repeat(2_001) }] }),
  ).toBeUndefined();
  expect(
    tuneTool.toRequest({ messages: [{ role: 'learner', text: 'a'.repeat(2_000) }] }),
  ).toBeDefined();
});

test('no address stays in a tune, its title or the words about it', () => {
  const found = findTune(
    `See www.example.zone now.\n${TUNE.replace('Happy', 'Song example.com')}\n"HTTP://example.zone" A4 |`,
  );

  expect(found).toMatchObject({ answer: 'See now.' });
  expect(JSON.stringify(found)).not.toMatch(/example/i);
});

test('of a very long chat only the newest turns go to the model, a learner first', () => {
  const turns = Array.from({ length: 5 }, () => [
    { role: 'learner', text: 'slower' },
    { role: 'ai', text: 'x'.repeat(5_000) },
  ]);

  const request = tuneTool.toRequest({
    messages: [...turns.flat(), { role: 'learner', text: 'faster' }],
  });

  expect(request?.messages).toHaveLength(7);
  expect(request?.messages[0]?.role).toBe('user');
});

test('a wish that is not a tune is answered in words that point to the Builder, with no tune', () => {
  expect(
    tuneTool.toReply('I only make tunes, but the Builder can do that.\n[[builder]]', undefined),
  ).toEqual({
    status: 200,
    body: { answer: 'I only make tunes, but the Builder can do that.', needsBuilder: true },
  });
});
