import { Gain } from 'tone';
import type { ThreadId } from '@rbs/plugin-api';

// About the time between two moves of a dragged slider, so the volume slides without steps or clicks.
const MIX_SLIDE_SECONDS = 0.03;

/** Each thread's own gain, which its voices meet in, and its place in the mix, 0 to 1. */
export type ThreadGains = {
  master: Gain;
  gains: Map<ThreadId, Gain>;
  mixes: Map<ThreadId, number>;
};

/** No gains yet. Each one made plays into `master`. */
export function makeThreadGains(master: Gain): ThreadGains {
  return { master, gains: new Map(), mixes: new Map() };
}

/** The thread of a channel like `3/sound.piano`, thread 3. A preview's channel has none. */
export function threadOf(channel: string): ThreadId | undefined {
  const threadId = /^(\d+)\//.exec(channel)?.[1];
  return threadId === undefined ? undefined : Number(threadId);
}

// Each beat of an on-every-beat action is a new thread, so the gains of ended threads would pile up.
/** Lets go of the gains of the threads that are not kept, as they will not sound again. */
export function letGoOfEnded(threads: ThreadGains, isKept: (thread: ThreadId) => boolean): void {
  for (const [thread, gain] of threads.gains) {
    if (isKept(thread)) continue;
    gain.dispose();
    threads.gains.delete(thread);
    threads.mixes.delete(thread);
  }
}

/** The gain a thread's voice plays into, at the mix the voice brings as it starts `at`. */
export function gainFor(threads: ThreadGains, thread: ThreadId, mix: number, at: number): Gain {
  const known = threads.gains.get(thread);
  if (known === undefined) {
    const made = new Gain(mix).connect(threads.master);
    threads.gains.set(thread, made);
    threads.mixes.set(thread, mix);
    return made;
  }
  // The next Play counts its threads from 1 again, so a kept gain may still have the last run's mix.
  if (threads.mixes.get(thread) !== mix) {
    known.gain.setValueAtTime(mix, at);
    threads.mixes.set(thread, mix);
  }
  return known;
}

/** Slides each thread's gain to its new mix from `now`, so a voice that sounds follows without a click. */
export function moveMixes(
  threads: ThreadGains,
  mixOf: (thread: ThreadId) => number,
  now: number,
): void {
  for (const [thread, gain] of threads.gains) {
    const mix = mixOf(thread);
    if (threads.mixes.get(thread) === mix) continue;
    gain.gain.rampTo(mix, MIX_SLIDE_SECONDS, now);
    threads.mixes.set(thread, mix);
  }
}

/** Lets go of every thread's gain. */
export function disposeThreadGains(threads: ThreadGains): void {
  letGoOfEnded(threads, () => false);
}
