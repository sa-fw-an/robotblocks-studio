import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { hashReporter } from '../routes/planet-keys.ts';

test("a reporter's hash needs the secret, so hashing every address can't find who reported", () => {
  const plainHash = createHash('sha256').update('10.0.0.1').digest('hex');

  expect(hashReporter('10.0.0.1', 'secret-a')).not.toBe(plainHash);
  expect(hashReporter('10.0.0.1', 'secret-a')).not.toBe(hashReporter('10.0.0.1', 'secret-b'));
  expect(hashReporter('10.0.0.1', 'secret-a')).toBe(hashReporter('10.0.0.1', 'secret-a'));
});
