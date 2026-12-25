import { expect, test } from 'vitest';
import { readConfig } from '../config.ts';

test('an empty environment gives port 8787 and the dev app pages', () => {
  const config = readConfig({});

  expect(config.port).toBe(8787);
  expect(config.allowedOrigins).toEqual(['http://localhost:5173', 'http://localhost:4173']);
});

test('the server listens only on this computer unless HOST says otherwise', () => {
  expect(readConfig({}).host).toBe('127.0.0.1');
  expect(readConfig({ HOST: '0.0.0.0' }).host).toBe('0.0.0.0');
});

test('PORT and ALLOWED_ORIGINS are read from the environment', () => {
  const config = readConfig({ PORT: '9000', ALLOWED_ORIGINS: 'http://a.test, http://b.test' });

  expect(config.port).toBe(9000);
  expect(config.allowedOrigins).toEqual(['http://a.test', 'http://b.test']);
});

test('a PORT that is not a port stops the server from starting', () => {
  expect(() => readConfig({ PORT: 'eighty' })).toThrow('PORT');
  expect(() => readConfig({ PORT: '70000' })).toThrow('PORT');
});

test('the whole environment is kept for the features to read', () => {
  expect(readConfig({ AI_MODEL: 'small' }).environment.AI_MODEL).toBe('small');
});

test('the server trusts a proxy only when TRUST_PROXY is yes', () => {
  expect(readConfig({}).trustsProxy).toBe(false);
  expect(readConfig({ TRUST_PROXY: 'yes' }).trustsProxy).toBe(true);
});

test('a PUBLIC or TRUST_PROXY that is not yes stops the server, so a typo is never missed', () => {
  expect(() => readConfig({ PUBLIC: 'true' })).toThrow('PUBLIC must be yes');
  expect(() => readConfig({ TRUST_PROXY: 'on' })).toThrow('TRUST_PROXY must be yes');
});

test('an ALLOWED_ORIGINS that is not a page address stops the server', () => {
  expect(() => readConfig({ ALLOWED_ORIGINS: '*' })).toThrow('ALLOWED_ORIGINS');
  expect(() => readConfig({ ALLOWED_ORIGINS: 'https://app.test/' })).toThrow('ALLOWED_ORIGINS');
});

test('there is no reports page unless REPORTS_PORT is set, and then only for this computer', () => {
  expect(readConfig({}).reportsPort).toBeUndefined();
  const config = readConfig({ HOST: '0.0.0.0', REPORTS_PORT: '8791' });

  expect(config.reportsPort).toBe(8791);
  expect(config.reportsHost).toBe('127.0.0.1');
});
