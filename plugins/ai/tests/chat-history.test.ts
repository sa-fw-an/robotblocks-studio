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

test('a short chat is sent whole', () => {
  expect(newestMessages(CHAT, 'learner', ROOMY)).toEqual(CHAT);
});

test('a chat over the count keeps its newest messages, starting with the learner', () => {
  const kept = newestMessages(CHAT, 'learner', { mostMessages: 4, mostCharacters: 1_000 });

  expect(kept.map((message) => message.text)).toEqual(['three', 'four', 'five']);
});

test('a chat over the characters drops its oldest messages first', () => {
  const kept = newestMessages(CHAT, 'learner', { mostMessages: 20, mostCharacters: 13 });

  expect(kept.map((message) => message.text)).toEqual(['three', 'four', 'five']);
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
