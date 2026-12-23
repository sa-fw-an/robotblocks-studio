import { rateLimit } from 'express-rate-limit';
import { IPV6_CALLER_BITS } from '../../caller-group.ts';

const ONE_HOUR_MS = 60 * 60 * 1000;

/** At most `limit` calls an hour from one caller, then 429 with `error`. */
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
