import { createHmac, randomBytes } from 'node:crypto';
import { callerGroup } from '../../caller-group.ts';

// The key is new each time the server starts, so nobody can work an address out from a kept mark.
const markKey = randomBytes(32);

/** A mark for who sent a report about one thing: the same sender gets the same one, and it never tells the address. */
export function markSender(address: string, about: string): string {
  return createHmac('sha256', markKey)
    .update(`${callerGroup(address)} ${about}`)
    .digest('base64url');
}
