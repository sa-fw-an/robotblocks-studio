/** One sound to book: a pitch in hertz, at a run time, for a length in seconds (07 §9.1). */
export type SoundBooking = {
  // When too many voices sound at once, the oldest in the same channel goes first (07 §12.1).
  channel: string;
  hz: number;
  at: number;
  length: number;
};

/** The `sound` service: "play this sound at this time" (07 §9). */
export type SoundService = {
  /** Books a sound at its exact run time. A time already past plays at once, never earlier. */
  play(booking: SoundBooking): void;
  /** Fades out every sound and cancels everything booked (07 §12.3). */
  silence(): void;
};
