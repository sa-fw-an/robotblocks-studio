import { readFileSync } from 'node:fs';
import jwt from 'jsonwebtoken';
import { config } from '../config/git-config.ts';

// GitHub takes an App token that ends at most 10 minutes from now. The minute less, and the minute back, cover a
// clock that runs a little fast.
const CLOCK_DRIFT_SECONDS = 60;
const TOKEN_LIFE_SECONDS = 9 * 60;

/** A short token, signed with the GitHub App's private key, that asks GitHub for an installation token. */
export function generateAppJWT(): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const payload = {
    iat: nowSeconds - CLOCK_DRIFT_SECONDS,
    exp: nowSeconds + TOKEN_LIFE_SECONDS,
    iss: config.appId,
  };
  const privateKey = readFileSync(config.privateKeyPath, 'utf8');
  return jwt.sign(payload, privateKey, { algorithm: 'RS256' });
}
