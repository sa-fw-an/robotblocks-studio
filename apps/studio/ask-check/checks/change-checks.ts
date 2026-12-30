import type { Check } from '../ask-types';
import type { Played } from '../play-project';
import type { Shape } from '../shapes';

type Speed = 'any speed' | 'same speed' | 'faster' | 'slower';
type Event = { at: number; key: string };

// How far, in seconds, a note may be from its place in the kept tune: a swing or a groove moves it a little.
const PLACE_SLACK = 0.07;
// One changed or lost note in twenty still keeps the tune.
const KEPT_SHARE = 0.95;
// Ten times as fast is another tune.
const LEAST_STRETCH = 0.1;
const SPEEDS: Record<Speed, (stretch: number) => boolean> = {
  'any speed': () => true,
  'same speed': (stretch) => Math.abs(stretch - 1) < 0.02,
  faster: (stretch) => stretch <= 1 / 1.04,
  slower: (stretch) => stretch >= 1.04,
};

function notesOf({ notes }: Played, shift = 0): Event[] {
  return notes.map(({ at, pitch }) => ({ at, key: String(Math.round(pitch + shift)) }));
}

function hitsOf({ hits }: Played): Event[] {
  return hits.map(({ at, drum }) => ({ at, key: drum }));
}

/** Finds the same events in the same order and rhythm, played at any one speed, and gives how many times longer they take. */
function findStretch(before: readonly Event[], after: readonly Event[]): number | undefined {
  const events = before.toSorted((one, two) => one.at - two.at);
  const [first] = events;
  const last = events.at(-1);
  if (first === undefined || last === undefined) return 1;
  const places = Map.groupBy(after, ({ key }) => key);
  const timesOf = (key: string) => places.get(key)?.map(({ at }) => at) ?? [];
  const isKept = (start: number, stretch: number) => {
    const kept = events.filter(({ at, key }) => {
      const place = start + (at - first.at) * stretch;
      return places.get(key)?.some((event) => Math.abs(event.at - place) < PLACE_SLACK);
    });
    return kept.length >= Math.ceil(events.length * KEPT_SHARE);
  };
  for (const start of timesOf(first.key)) {
    const stretches = timesOf(last.key).map((end) => (end - start) / (last.at - first.at));
    const found = stretches.find((stretch) => stretch > LEAST_STRETCH && isKept(start, stretch));
    if (found !== undefined) return found;
  }
  return undefined;
}

/** Every note still plays, in the same rhythm, at this speed. With `shift`, that many semitones higher. */
export function keepsTune(speed: Speed = 'any speed', shift = 0): Check {
  return ({ before, after }) => {
    const stretch = findStretch(notesOf(before, shift), notesOf(after));
    if (stretch === undefined) return `the tune is not kept, ${shift} semitones higher`;
    if (SPEEDS[speed](stretch)) return undefined;
    return `it takes ${stretch.toFixed(2)} times as long, not ${speed}`;
  };
}

export const keepsDrums: Check = ({ before, after }) =>
  findStretch(hitsOf(before), hitsOf(after)) === undefined ? 'the drums are not kept' : undefined;

function placeOf({ kind, points }: Shape): string {
  return `${kind} ${points.map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`).join(' ')}`;
}

/** Everything drawn before is still drawn in its place, in any color. */
export const keepsPicture: Check = ({ before, after }) => {
  const drawn = after.shapes.map(placeOf);
  const lost = before.shapes.filter((shape) => !drawn.includes(placeOf(shape)));
  return lost.length === 0 ? undefined : `${lost.length} shapes of the picture are gone`;
};

/** No block is added, taken away or changed. */
export const leavesBlocks: Check = ({ before, after }) =>
  JSON.stringify(before.project.blocks) === JSON.stringify(after.project.blocks)
    ? undefined
    : 'it changed the blocks';
