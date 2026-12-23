import { generateKeyPairSync, verify } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test, vi } from 'vitest';
import { generateAppJWT } from '../../git-planet/lib/generate-jwt.ts';
import { fieldOf } from '../../json.ts';

const keys = vi.hoisted(() => ({ path: '' }));
vi.mock('../../git-planet/config/git-config.ts', () => ({
  config: {
    appId: '12345',
    get privateKeyPath() {
      return keys.path;
    },
  },
}));

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keyFolder = mkdtempSync(join(tmpdir(), 'planet-key-'));
keys.path = join(keyFolder, 'private-key.pem');
writeFileSync(keys.path, privateKey.export({ type: 'pkcs8', format: 'pem' }));

afterAll(() => {
  rmSync(keyFolder, { recursive: true, force: true });
});

function readPart(part: string | undefined): unknown {
  return JSON.parse(Buffer.from(part ?? '', 'base64url').toString());
}

test('the App token is an RS256 JWT signed with the App key, for the App, ending within the 10 minutes GitHub allows', () => {
  const [header, payload, signature] = generateAppJWT().split('.');

  const isSigned = verify(
    'RSA-SHA256',
    Buffer.from(`${String(header)}.${String(payload)}`),
    publicKey,
    Buffer.from(signature ?? '', 'base64url'),
  );

  expect(isSigned).toBe(true);
  expect(readPart(header)).toEqual({ alg: 'RS256', typ: 'JWT' });
  const claims = readPart(payload);
  expect(claims).toMatchObject({ iss: '12345' });
  // The minute back at the start, and 9 minutes from now.
  expect(Number(fieldOf(claims, 'exp')) - Number(fieldOf(claims, 'iat'))).toBe(10 * 60);
});
