import type { Booking } from '@rbs/plugin-api';
import type { SoundBookings } from '../sound/services';

/** Samples a second: CD quality, the rate most music programs expect. */
export const SAMPLE_RATE = 44100;
/** The last notes and effects fade out in this tail. */
export const TAIL_SECONDS = 1.5;
/** Seconds of song in one piece. The bar moves, and Cancel is heard, between pieces. Short ones are
 * quicker: the browser works on every note of a piece for the piece's whole length. */
export const PIECE_SECONDS = 20;
// A cymbal or a long release rings on after its booking ends, so each piece runs on this much.
const RING_SECONDS = 8;

/** One part of the song, with its bookings timed from the piece's own start. `seconds` runs past
 * its own part, so its last notes ring on over the next piece. */
export type SoundPiece = { start: number; seconds: number; bookings: Booking[] };

/** Whether this booking makes a sound: a note or a drum hit. */
export function isSound(booking: Booking): boolean {
  return booking.name === 'sound.note' || booking.name === 'sound.hit';
}

function endOf(booking: Booking): number {
  // The sound plugin records exactly these types under these names.
  const { length } = booking.data as SoundBookings['sound.note' | 'sound.hit'];
  return booking.runTime + length;
}

// A sound also holds its own start in `at`, so both move.
function moveEarlier(booking: Booking, seconds: number): Booking {
  const runTime = booking.runTime - seconds;
  if (!isSound(booking)) return { ...booking, runTime };
  const sound = booking.data as SoundBookings['sound.note' | 'sound.hit']; // As in `endOf`.
  return { ...booking, runTime, data: { ...sound, at: sound.at - seconds } };
}

// The volume set last before this piece still holds in it.
function volumeAt(start: number, bookings: readonly Booking[]): Booking[] {
  const earlier = bookings.filter(
    ({ name, runTime }) => name === 'sound.masterVolume' && runTime < start,
  );
  return earlier.slice(-1).map((booking) => ({ ...booking, runTime: 0 }));
}

function makePiece(bookings: readonly Booking[], start: number, songSeconds: number): SoundPiece {
  const ownEnd = start + PIECE_SECONDS;
  const startsHere = ({ runTime }: Booking) => runTime >= start && runTime < ownEnd;
  const sounds = bookings.filter((booking) => isSound(booking) && startsHere(booking));
  const lastEnd = sounds.reduce((latest, sound) => Math.max(latest, endOf(sound)), ownEnd);
  const end = Math.min(lastEnd + RING_SECONDS, songSeconds);
  // A volume change or a stop also reaches the sounds that last into the next piece.
  const reachesPiece = (booking: Booking) =>
    isSound(booking) ? startsHere(booking) : booking.runTime >= start && booking.runTime < end;
  const own = bookings.filter(reachesPiece).map((booking) => moveEarlier(booking, start));
  return { start, seconds: end - start, bookings: [...volumeAt(start, bookings), ...own] };
}

/** Cuts a song's sound bookings into short pieces, in order. A piece where nothing starts is left out. */
export function cutIntoPieces(bookings: readonly Booking[], songSeconds: number): SoundPiece[] {
  const count = Math.ceil(songSeconds / PIECE_SECONDS);
  const pieces = Array.from({ length: count }, (_unused, index) =>
    makePiece(bookings, index * PIECE_SECONDS, songSeconds),
  );
  return pieces.filter((piece) => piece.bookings.some(isSound));
}
