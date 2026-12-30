import { rateLimit } from 'express-rate-limit';
import { IPV6_CALLER_BITS } from '../../caller-group.ts';
import { signedInAccount } from '../middleware/signed-in.ts';

const ONE_HOUR_MS = 60 * 60 * 1000;

/** At most `limit` calls an hour from one caller, then 429 with `error`. A class shares one address, so it must fit one. */
export function hourlyLimit(limit: number, error: string) {
  return rateLimit({
    windowMs: ONE_HOUR_MS,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    ipv6Subnet: IPV6_CALLER_BITS,
    message: { error },
  });
}

/** At most `limit` calls an hour from one account, from however many addresses, then 429 with `error`. Only the limit
 * for the address counts a call from someone not signed in. */
export function hourlyAccountLimit(limit: number, error: string) {
  return rateLimit({
    windowMs: ONE_HOUR_MS,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => signedInAccount(req) === undefined,
    keyGenerator: (req) => String(signedInAccount(req)?.accountId),
    message: { error },
  });
}
