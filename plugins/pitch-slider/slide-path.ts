/** A moment while sliding: the pitch heard from `time` on, in page milliseconds. Null is silence, after a slider is let go. */
export type SlideMoment = { time: number; hz: number | null };

/** One step of a recording: a pitch, or null for a rest, and its length in sixteenth notes. */
export type SlideStep = { hz: number | null; sixteenths: number };

const CENTS_PER_OCTAVE = 1200;
// A hand never holds a slider quite still, so pitches closer than this are one long note.
const SAME_PITCH_CENTS = 3;

function isSamePitch(first: number | null, second: number | null): boolean {
  if (first === null || second === null) return first === second;
  return Math.abs(Math.log2(first / second)) * CENTS_PER_OCTAVE < SAME_PITCH_CENTS;
}

function pitchAt(path: readonly SlideMoment[], time: number): number | null {
  return path.findLast((moment) => moment.time <= time)?.hz ?? null;
}

/** Reads a path once every sixteenth note, from its first sound to its last, and joins steps of one pitch. The last moment must be a silence. */
export function readSteps(
  path: readonly SlideMoment[],
  sixteenthMilliseconds: number,
): SlideStep[] {
  const start = path[0]?.time;
  const end = path.at(-1)?.time;
  if (start === undefined || end === undefined) return [];
  const count = Math.max(1, Math.round((end - start) / sixteenthMilliseconds));
  const steps: SlideStep[] = [];
  for (let sixteenth = 0; sixteenth < count; sixteenth += 1) {
    const hz = pitchAt(path, start + sixteenth * sixteenthMilliseconds);
    const last = steps.at(-1);
    if (last !== undefined && isSamePitch(last.hz, hz)) last.sixteenths += 1;
    else steps.push({ hz, sixteenths: 1 });
  }
  return steps;
}

/** The steps cut at each rest: every slide on its own, and the rests between them. */
export function splitAtRests(steps: readonly SlideStep[]): SlideStep[][] {
  const parts: SlideStep[][] = [];
  steps.forEach((step, index) => {
    const before = steps[index - 1];
    const isSameSlide = before !== undefined && before.hz !== null && step.hz !== null;
    if (isSameSlide) parts.at(-1)?.push(step);
    else parts.push([step]);
  });
  return parts;
}
