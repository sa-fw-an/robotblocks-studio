import type { PullRequest } from '../lib/git-host.ts';
import { httpError } from '../lib/http-error.ts';
import { OFFERS_SHARE_BYTES } from '../lib/storage.ts';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MOST_OFFER_BYTES = 1_000_000;
// Anyone may fork and offer, so a project keeps only so many offers waiting, and one caller can't send
// them all. A class shares one address, so a caller gets a good part of them.
const MOST_OPEN_OFFERS = 30;
const MOST_FROM_CALLER = 10;
const MOST_CALLER_BYTES = 2_000_000;

/** Someone's offer to a project: who sends it, by caller group, and how big its save is. */
export type NewOffer = { baseRepo: string; caller: string; bytes: number };

// What each caller offered to each project today, in memory only: no address is written to disk.
const offered = { day: 0, byCaller: new Map<string, { count: number; bytes: number }>() };

/** Throws 413 or 429 when an offer is too big, or too many wait on the project or came from this caller today. */
export function checkOffer({ baseRepo, caller, bytes }: NewOffer, open: PullRequest[]): void {
  if (bytes > MOST_OFFER_BYTES) throw httpError(413, 'offer-too-big');
  const openBytes = open.reduce((total, offer) => total + (offer.bytes ?? 0), 0);
  if (open.length >= MOST_OPEN_OFFERS || openBytes + bytes > OFFERS_SHARE_BYTES) {
    throw httpError(429, 'too-many-offers');
  }
  const today = Math.floor(Date.now() / ONE_DAY_MS);
  if (today !== offered.day) offered.byCaller.clear();
  offered.day = today;
  // No caller group holds a space, so two pairs never make the same key.
  const key = `${caller} ${baseRepo}`;
  const sent = offered.byCaller.get(key) ?? { count: 0, bytes: 0 };
  if (sent.count >= MOST_FROM_CALLER || sent.bytes + bytes > MOST_CALLER_BYTES) {
    throw httpError(429, 'too-many-offers');
  }
  offered.byCaller.set(key, { count: sent.count + 1, bytes: sent.bytes + bytes });
}
