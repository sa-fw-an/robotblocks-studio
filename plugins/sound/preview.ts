import type { HitBooking, NoteBooking, PreviewStep } from './services';

// The first step starts this long after the click, so it is booked ahead of the sound clock.
const LEAD_SECONDS = 0.05;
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

// Every step is booked on the sound clock, so the preview keeps time however busy the page is.
function bookSteps(parts: PreviewParts, steps: readonly PreviewStep[], startsAt: number): void {
  let at = startsAt;
  for (const step of steps) {
    for (const note of step.notes) parts.bookNote(note, at);
    for (const hit of step.hits) parts.bookHit(hit, at);
    at += step.seconds;
  }
}

// Page timers only light each step as it sounds; they never decide when a sound plays.
function showInTime(
  steps: readonly PreviewStep[],
  showStep: (step: number | undefined) => void,
): ReturnType<typeof setTimeout>[] {
  let seconds = LEAD_SECONDS;
  const timers = steps.map((step, place) => {
    const timer = setTimeout(() => {
      showStep(place);
    }, seconds * MILLISECONDS_PER_SECOND);
    seconds += step.seconds;
    return timer;
  });
  const end = setTimeout(() => {
    showStep(undefined);
  }, seconds * MILLISECONDS_PER_SECOND);
  return [...timers, end];
}

/** Plays the steps one after another once their instruments are ready, lighting each with `showStep`. Gives back a stop. */
export function playPreview(
  parts: PreviewParts,
  steps: readonly PreviewStep[],
  showStep: (step: number | undefined) => void,
): () => void {
  let timers: ReturnType<typeof setTimeout>[] = [];
  let isStopped = false;
  void parts.load(instrumentsOf(steps)).then(() => {
    if (isStopped) return;
    bookSteps(parts, steps, parts.now() + LEAD_SECONDS);
    timers = showInTime(steps, showStep);
  });
  return () => {
    isStopped = true;
    for (const timer of timers) clearTimeout(timer);
    // A sound already started rings out, as a key let go of does; what is still to come is cancelled.
    parts.cancelAfter(channelsOf(steps), parts.now());
    showStep(undefined);
  };
}
