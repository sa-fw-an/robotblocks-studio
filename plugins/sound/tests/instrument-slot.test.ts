import { expect, test } from 'vitest';
import { instrumentSlot } from '../instrument-slot';

test("the slot shows the sound plugin's own instruments by short name, and a value that is not text as nothing", () => {
  expect(instrumentSlot.toText('sound.piano')).toBe('piano');
  expect(instrumentSlot.toText('drums.kick')).toBe('drums.kick');
  expect(instrumentSlot.toText(42)).toBe('');
});

test('typed text becomes a full instrument name; empty text is none, so the slot keeps its last good value', () => {
  expect(instrumentSlot.fromText(' Piano ')).toBe('sound.piano');
  expect(instrumentSlot.fromText('double bass')).toBe('sound.double-bass');
  expect(instrumentSlot.fromText('drums.kick')).toBe('drums.kick');
  expect(instrumentSlot.fromText('  ')).toBeUndefined();
});
