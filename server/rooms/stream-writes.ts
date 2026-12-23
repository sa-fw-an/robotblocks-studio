import type { MemberStream } from './room-types.ts';

/** Whether a stream takes more now: not blocked, and not ended or cut off while its 'close' event is still on the way. */
export function canWrite({ isBlocked, response }: MemberStream): boolean {
  return !isBlocked && !response.writableEnded && !response.destroyed;
}

/** Writes an event to a stream, and notes when its reader is slow. */
export function write(stream: MemberStream, event: string | Buffer): void {
  // `write` says false when the reader is slow; 'drain' tells when it has caught up.
  stream.isBlocked = !stream.response.write(event);
}

/** Ends a stream with a last event. A blocked reader would never take it, so that one is cut off. */
export function closeStream(stream: MemberStream, lastEvent: string): void {
  if (stream.isBlocked) stream.response.destroy();
  else stream.response.end(lastEvent);
}
