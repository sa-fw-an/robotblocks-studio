import { expect, test } from 'vitest';
import { readConfig } from '../config.ts';

const APP = { ALLOWED_ORIGINS: 'https://app.example.org' };
const PLANET = { GIT_PLANET: 'on', PLANET_STORAGE_MB: '2000' };
const AI = {
  AI_BASE_URL: 'https://ai.example.org/v1',
  AI_MODEL: 'small',
  AI_PER_MINUTE: '5',
  AI_PER_CALLER_DAILY: '20',
  AI_DAILY_TOTAL: '100',
};

test('a public server with every limit written down starts', () => {
  const config = readConfig({ PUBLIC: 'yes', ...APP, ...PLANET, ...AI });

  expect(config.allowedOrigins).toEqual(['https://app.example.org']);
});

test('a public server without ALLOWED_ORIGINS does not start', () => {
  expect(() => readConfig({ PUBLIC: 'yes' })).toThrow('needs ALLOWED_ORIGINS');
});

test.each(['http://app.example.org', 'https://localhost'])(
  'a public server does not let the page at %s call it',
  (origin) => {
    expect(() => readConfig({ PUBLIC: 'yes', ALLOWED_ORIGINS: origin })).toThrow('only https');
  },
);

test('a public server with Planet needs a limit for its storage', () => {
  expect(() => readConfig({ PUBLIC: 'yes', ...APP, GIT_PLANET: 'on' })).toThrow(
    'needs PLANET_STORAGE_MB',
  );
});

test('a public server with the AI tools needs each of their limits', () => {
  for (const name of ['AI_PER_MINUTE', 'AI_PER_CALLER_DAILY', 'AI_DAILY_TOTAL']) {
    expect(() => readConfig({ PUBLIC: 'yes', ...APP, ...AI, [name]: '' })).toThrow(`needs ${name}`);
  }
});

test('a server the live app may call is public, even when PUBLIC was forgotten', () => {
  expect(() => readConfig({ ...APP, GIT_PLANET: 'on' })).toThrow('needs PLANET_STORAGE_MB');
});

test('a server for this computer needs none of these limits', () => {
  expect(() => readConfig({ GIT_PLANET: 'on', ...AI, AI_DAILY_TOTAL: '' })).not.toThrow();
});
