import { expect, test } from 'vitest';
import { newestMessages } from '../chat-history';

const CHAT = [
  { role: 'learner', text: 'one' },
  { role: 'ai', text: 'two' },
  { role: 'learner', text: 'three' },
  { role: 'ai', text: 'four' },
  { role: 'learner', text: 'five' },
];
const ROOMY = { mostMessages: 20, mostCharacters: 1_000 };

test('a chat over the count or the characters drops its oldest messages, and starts with the learner', () => {
  const keptOf = (limits: Parameters<typeof newestMessages>[2]) =>
    newestMessages(CHAT, 'learner', limits).map((message) => message.text);

  expect(keptOf(ROOMY)).toEqual(['one', 'two', 'three', 'four', 'five']);
  expect(keptOf({ ...ROOMY, mostMessages: 4 })).toEqual(['three', 'four', 'five']);
  expect(keptOf({ ...ROOMY, mostCharacters: 13 })).toEqual(['three', 'four', 'five']);
});

test('the newest message is kept even when it is long on its own', () => {
  const long = [{ role: 'learner', text: 'x'.repeat(50) }];

  expect(newestMessages(long, 'learner', { mostMessages: 20, mostCharacters: 10 })).toEqual(long);
});

test('a talk that must start with the mentor drops a learner message at its start', () => {
  const talk = [
    { role: 'mentor', text: 'a' },
    { role: 'learner', text: 'b' },
    { role: 'mentor', text: 'c' },
    { role: 'learner', text: 'd' },
  ];

  const kept = newestMessages(talk, 'mentor', { mostMessages: 3, mostCharacters: 100 });

  expect(kept.map((message) => message.text)).toEqual(['c', 'd']);
  expect(newestMessages([], 'mentor', ROOMY)).toEqual([]);
});
