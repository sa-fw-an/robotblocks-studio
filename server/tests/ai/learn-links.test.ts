import { expect, test } from 'vitest';
import { learnLinksFor, learnLinksRule } from '../../ai/learn-links.ts';
import { takeLinks, withoutLinks } from '../../ai/take-links.ts';

// Reading every place again from every letter takes seconds, and the server answers nobody meanwhile.
const MOST_READ_MS = 500;

test('a question about rhythm is offered two places to play and two to read', () => {
  const links = learnLinksFor('How do I make a drum rhythm?');

  expect(links.map((link) => link.title)).toEqual([
    'Make beats (Ableton)',
    'Rhythm (Chrome Music Lab)',
    'Drum kit (Simple Wikipedia)',
    'Rhythm (Simple Wikipedia)',
  ]);
});

test('a question with nothing to learn more about gets no places and no rule', () => {
  expect(learnLinksFor('why is it red?')).toEqual([]);
  expect(learnLinksRule([])).toBe('');
});

test('the rule lists the checked places and forbids any other address', () => {
  const rule = learnLinksRule(learnLinksFor('a sad song in a minor key'));

  expect(rule).toContain('- Minor scales (Ableton): https://learningmusic.ableton.com/');
  expect(rule).toContain('never write any other link or address');
});

test('a link to a checked place is taken out of the words and listed', () => {
  const offered = learnLinksFor('rhythm');
  const url = offered[1]?.url ?? '';

  const taken = takeLinks(`Chrome Music Lab has a [rhythm toy](${url}) to play with.`, offered);

  expect(taken).toEqual({
    text: 'Chrome Music Lab has a rhythm toy to play with.',
    links: [{ title: 'rhythm toy', url }],
  });
});

test('a made-up link keeps its words and loses its address, and a bare address goes too', () => {
  const taken = takeLinks(
    'See [this page](https://made.up/page) or https://made.up/other. Have fun.',
    learnLinksFor('rhythm'),
  );

  expect(taken).toEqual({ text: 'See this page or . Have fun.', links: [] });
});

test('a bare checked address is listed by its title', () => {
  const offered = learnLinksFor('blues');

  const taken = takeLinks(`Read about it at ${offered[0]?.url ?? ''}.`, offered);

  expect(taken).toEqual({ text: 'Read about it at .', links: offered });
});

test.each([
  'https://example.zone/x',
  'HTTP://EXAMPLE.ZONE',
  'www.example.zone',
  'example-place.com',
  'play.example.co.uk/now',
  'example.zone/page',
  'плохо.com',
])('the address %s is taken out, however it is written', (address) => {
  expect(withoutLinks(`Go to ${address} now`)).toBe('Go to now');
});

test.each(['Try mouse.forward(100) next.', 'It is 1/4.And then 3.5 beats, e.g. a rest.'])(
  'words and code that are no address stay: %s',
  (words) => {
    expect(withoutLinks(words)).toBe(words);
  },
);

test.each(['[', '-', '1.', '[a]('])('an answer of 40,000 letters of %s is read at once', (part) => {
  const start = performance.now();

  withoutLinks(part.repeat(40_000 / part.length));

  expect(performance.now() - start).toBeLessThan(MOST_READ_MS);
});
