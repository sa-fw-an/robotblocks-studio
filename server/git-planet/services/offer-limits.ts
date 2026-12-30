import type { PullRequest } from '../lib/git-host.ts';
import { httpError } from '../lib/http-error.ts';
import { OFFERS_SHARE_BYTES } from '../lib/storage.ts';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MOST_OFFER_BYTES = 1_000_000;
// Anyone may fork and offer, so a project keeps only so many offers waiting: enough for a class.
const MOST_OPEN_OFFERS = 60;
// What one account, and one address, which a class shares, may offer to one project in a day.
const ACCOUNT_SHARE = { count: 10, bytes: 2_000_000 };
const CALLER_SHARE = { count: 150, bytes: 10_000_000 };

/** Someone's offer to a project: who sends it, by username and caller group, and how big its save is. */
export type NewOffer = { baseRepo: string; username: string; caller: string; bytes: number };

type Offered = { count: number; bytes: number };

// What each sender offered to each project today, in memory only: no address is written to disk.
const offered = { day: 0, bySender: new Map<string, Offered>() };

/** Throws 413 or 429 when an offer is too big, or too many wait on the project or came from this sender today. `open` are
 * the offers that stay once this one is made. */
export function checkOffer(offer: NewOffer, open: PullRequest[]): void {
  const { baseRepo, username, caller, bytes } = offer;
  if (bytes > MOST_OFFER_BYTES) throw httpError(413, 'offer-too-big');
  const openBytes = open.reduce((total, each) => total + (each.bytes ?? 0), 0);
  if (open.length >= MOST_OPEN_OFFERS || openBytes + bytes > OFFERS_SHARE_BYTES) {
    throw httpError(429, 'too-many-offers');
  }
  const today = Math.floor(Date.now() / ONE_DAY_MS);
  if (today !== offered.day) offered.bySender.clear();
  offered.day = today;
  // No username or caller group holds a space, so two never make the same key.
  const senders = [
    { key: `account ${username} ${baseRepo}`, most: ACCOUNT_SHARE },
    { key: `${caller} ${baseRepo}`, most: CALLER_SHARE },
  ].map(({ key, most }) => {
    const sent = offered.bySender.get(key) ?? { count: 0, bytes: 0 };
    return { key, most, now: { count: sent.count + 1, bytes: sent.bytes + bytes } };
  });
  if (senders.some(({ most, now }) => now.count > most.count || now.bytes > most.bytes)) {
    throw httpError(429, 'too-many-offers');
  }
  for (const { key, now } of senders) offered.bySender.set(key, now);
}
