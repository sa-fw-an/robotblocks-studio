import { expect, test } from 'vitest';
import { callerGroup } from '../caller-group.ts';

test('two IPv6 addresses in one /56 are one caller, and the next /56 is another', () => {
  expect(callerGroup('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:0::/56');
  expect(callerGroup('2001:0db8:0001:00ff:bbbb:cccc:dddd:eeee')).toBe('2001:db8:1:0::/56');
  expect(callerGroup('2001:db8:1:12ab::1')).toBe('2001:db8:1:1200::/56');
});

test('an IPv6 address with :: early still keeps its first 56 bits', () => {
  expect(callerGroup('2001:db8::5')).toBe('2001:db8:0:0::/56');
  expect(callerGroup('::1')).toBe('0:0:0:0::/56');
});

test('an IPv4 address is its own caller, even on an IPv6 socket', () => {
  expect(callerGroup('10.0.0.1')).toBe('10.0.0.1');
  expect(callerGroup('::ffff:10.0.0.1')).toBe('10.0.0.1');
});

test('a zone after % is left out', () => {
  expect(callerGroup('fe80::1%eth0')).toBe('fe80:0:0:0::/56');
});

test('something that is not an address is kept as it is', () => {
  expect(callerGroup('')).toBe('');
  expect(callerGroup('1::2::3')).toBe('1::2::3');
});
