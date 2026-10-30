/** A tempo, in quarter notes per minute, from a run time on, and the tick that run time falls on. */
export type TempoStep = { seconds: number; tick: number; quartersPerMinute: number };

/** A tempo change the program made at a run time. */
export type TempoChange = { seconds: number; quartersPerMinute: number };

// MIDI files are written with 480 ticks to a quarter note, a common choice.
export const TICKS_PER_QUARTER = 480;
const SECONDS_PER_MINUTE = 60;

function stepAt(steps: readonly TempoStep[], seconds: number): TempoStep {
  const step = steps.findLast((candidate) => candidate.seconds <= seconds);
  if (step === undefined) throw new Error('A tempo map starts at run time 0');
  return step;
}

/** The tick a run time falls on, counting quarter notes at each tempo in turn. */
export function tickAt(steps: readonly TempoStep[], seconds: number): number {
  const step = stepAt(steps, seconds);
  const quarters = ((seconds - step.seconds) * step.quartersPerMinute) / SECONDS_PER_MINUTE;
  return step.tick + Math.round(quarters * TICKS_PER_QUARTER);
}

/** The tempo steps of a run that starts at one tempo, then makes these changes in time order. */
export function makeTempoMap(
  startQuartersPerMinute: number,
  changes: readonly TempoChange[],
): TempoStep[] {
  const steps: TempoStep[] = [{ seconds: 0, tick: 0, quartersPerMinute: startQuartersPerMinute }];
  for (const change of changes) {
    const last = stepAt(steps, change.seconds);
    if (change.quartersPerMinute === last.quartersPerMinute) continue;
    // Two changes at one run time: the later one wins.
    if (change.seconds === last.seconds) {
      last.quartersPerMinute = change.quartersPerMinute;
      continue;
    }
    const tick = tickAt(steps, change.seconds);
    steps.push({ seconds: change.seconds, tick, quartersPerMinute: change.quartersPerMinute });
  }
  return steps;
}
