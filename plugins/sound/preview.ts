import type { HitBooking, NoteBooking, PreviewStep } from './services';

// The first step starts this long after the click, so it is booked ahead of the sound clock.
const LEAD_SECONDS = 0.05;
// Steps that go on from the last ones are booked this long before those end, so a busy page never makes them late.
const BOOK_AHEAD_SECONDS = 1;
const MILLISECONDS_PER_SECOND = 1000;

/** What a preview needs from the sound service. Times are clock times. */
export type PreviewParts = {
  now(): number;
  load(instruments: readonly string[]): Promise<unknown>;
  bookNote(note: Omit<NoteBooking, 'at'>, at: number): void;
  bookHit(hit: Omit<HitBooking, 'at'>, at: number): void;
  // Cancels every voice on these channels that starts after `at`.
  cancelAfter(channels: readonly string[], at: number): void;
};

function channelsOf(steps: readonly PreviewStep[]): string[] {
  const sounds = steps.flatMap((step) => [...step.notes, ...step.hits]);
  return [...new Set(sounds.map((sound) => sound.channel))];
}

function instrumentsOf(steps: readonly PreviewStep[]): string[] {
  return steps.flatMap((step) => [...step.notes, ...step.hits].map((sound) => sound.instrument));
}

// Every step is booked on the sound clock, so the preview keeps time however busy the page is. Gives back when they end.
function bookSteps(parts: PreviewParts, steps: readonly PreviewStep[], startsAt: number): number {
  let at = startsAt;
  for (const step of steps) {
    for (const note of step.notes) parts.bookNote(note, at);
    for (const hit of step.hits) parts.bookHit(hit, at);
    at += step.seconds;
  }
  return at;
}

type Timers = Set<ReturnType<typeof setTimeout>>;

function later(timers: Timers, seconds: number, happen: () => void): void {
  const timer = setTimeout(() => {
    timers.delete(timer);
    happen();
  }, seconds * MILLISECONDS_PER_SECOND);
  timers.add(timer);
}

// Page timers only light each step as it sounds; they never decide when a sound plays.
function showInTime(
  timers: Timers,
  steps: readonly PreviewStep[],
  startsIn: number,
  showStep: (place: number) => void,
): void {
  let seconds = startsIn;
  for (const [place, step] of steps.entries()) {
    later(timers, seconds, () => {
      showStep(place);
    });
    seconds += step.seconds;
  }
}

/** Plays the steps one after another once their instruments are ready, lighting each with `showStep`, then those `nextSteps` gives, if any. Gives back a stop. */
export function playPreview(
  parts: PreviewParts,
  steps: readonly PreviewStep[],
  showStep: (step: number | undefined) => void,
  nextSteps?: () => readonly PreviewStep[],
): () => void {
  const timers: Timers = new Set();
  const channels = new Set<string>();
  let isStopped = false;
  // `before` is how many steps came before these, so their places count on.
  const playFrom = (startsAt: number, lot: readonly PreviewStep[], before: number): void => {
    const now = parts.now();
    for (const channel of channelsOf(lot)) channels.add(channel);
    const endsAt = bookSteps(parts, lot, startsAt);
    showInTime(timers, lot, startsAt - now, (place) => {
      showStep(before + place);
    });
    if (nextSteps === undefined) {
      later(timers, endsAt - now, () => {
        showStep(undefined);
      });
      return;
    }
    later(timers, endsAt - now - BOOK_AHEAD_SECONDS, () => {
      // Steps that come too late, after the page was busy for long, start afresh.
      const isLate = endsAt < parts.now();
      const nextAt = isLate ? parts.now() + LEAD_SECONDS : endsAt;
      playFrom(nextAt, nextSteps(), before + lot.length);
    });
  };
  void parts.load(instrumentsOf(steps)).then(() => {
    if (!isStopped) playFrom(parts.now() + LEAD_SECONDS, steps, 0);
  });
  return () => {
    isStopped = true;
    for (const timer of timers) clearTimeout(timer);
    // A sound already started rings out, as a key let go of does; what is still to come is cancelled.
    parts.cancelAfter([...channels], parts.now());
    showStep(undefined);
  };
}
