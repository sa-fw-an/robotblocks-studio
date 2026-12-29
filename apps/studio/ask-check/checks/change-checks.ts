import type { Check } from '../ask-types';
import type { HeardHit, HeardNote, Played } from '../play-project';
import type { Shape } from '../shapes';
import { hasBass, tempoOf } from './music-checks';

type Event = { at: number; key: string };

// How far, in seconds, a note may be from its place in the kept tune: a swing or a groove moves it a little.
const PLACE_SLACK = 0.07;
// One changed or lost note in twenty still keeps the tune.
const KEPT_SHARE = 0.95;
// Ten times as fast is another tune.
const LEAST_STRETCH = 0.1;
const LEAST_SPEED_CHANGE = 1.04;

function eventsOfNotes(notes: readonly HeardNote[], shift = 0): Event[] {
  return notes
    .map(({ at, pitch }) => ({ at, key: String(Math.round(pitch + shift)) }))
    .toSorted((first, second) => first.at - second.at);
}

function eventsOfHits(hits: readonly HeardHit[]): Event[] {
  return hits
    .map(({ at, drum }) => ({ at, key: drum }))
    .toSorted((first, second) => first.at - second.at);
}

function isKeptAt(events: readonly Event[], places: Map<string, number[]>, line: [number, number]) {
  const [delay, stretch] = line;
  let missesLeft = Math.floor(events.length * (1 - KEPT_SHARE));
  const start = events[0]?.at ?? 0;
  return events.every(({ at, key }) => {
    const place = delay + (at - start) * stretch;
    const isThere = places.get(key)?.some((time) => Math.abs(time - place) < PLACE_SLACK) ?? false;
    if (!isThere) missesLeft -= 1;
    return missesLeft >= 0;
  });
}

function placesOf(events: readonly Event[]): Map<string, number[]> {
  const byKey = Map.groupBy(events, ({ key }) => key);
  return new Map([...byKey].map(([key, group]) => [key, group.map(({ at }) => at)]));
}

/** Finds the same events in the same order and rhythm, played at any one speed, and gives how many times longer they take. */
function findStretch(events: readonly Event[], after: readonly Event[]): number | undefined {
  const [first] = events;
  if (first === undefined) return 1;
  const places = placesOf(after);
  const starts = places.get(first.key) ?? [];
  const last = events.findLast(({ at }) => at > first.at);
  if (last === undefined) return starts.length > 0 ? 1 : undefined;
  const ends = places.get(last.key) ?? [];
  const stretches = starts.flatMap((start) =>
    ends
      .map((end): [number, number] => [start, (end - start) / (last.at - first.at)])
      .filter(([, stretch]) => stretch > LEAST_STRETCH),
  );
  return stretches.find((line) => isKeptAt(events, places, line))?.[1];
}

function stretchOf(before: Played, after: Played, shift = 0): number | undefined {
  return findStretch(eventsOfNotes(before.notes, shift), eventsOfNotes(after.notes));
}

/** Every note still plays, in the same rhythm, at any one speed. With `shift`, that many semitones higher. */
export function keepsTune(shift = 0): Check {
  return ({ before, after }) => {
    if (stretchOf(before, after, shift) !== undefined) return undefined;
    return shift === 0 ? 'the tune is not kept' : `the tune is not ${shift} semitones from before`;
  };
}

/** The tune keeps its own notes and speed. */
export const keepsSpeed: Check = ({ before, after }) => {
  const stretch = stretchOf(before, after) ?? 1;
  return Math.abs(stretch - 1) < 0.02 ? undefined : 'the speed changed';
};

export const keepsDrums: Check = ({ before, after }) =>
  findStretch(eventsOfHits(before.hits), eventsOfHits(after.hits)) === undefined
    ? 'the drums are not kept'
    : undefined;

/** The same tune takes less time, or with `slower` more. */
export function changesSpeed(way: 'faster' | 'slower'): Check {
  return ({ before, after }) => {
    const [was, is] = [tempoOf(before) ?? 0, tempoOf(after) ?? 0];
    const stretch = stretchOf(before, after) ?? was / is;
    const change = way === 'faster' ? 1 / stretch : stretch;
    if (change >= LEAST_SPEED_CHANGE) return undefined;
    return `it is not ${way}: it takes ${stretch.toFixed(2)} times as long`;
  };
}

/** New low notes under the tune that was there. */
export const addsBass: Check = (outcome) => {
  const { before, after } = outcome;
  if (after.notes.length <= before.notes.length) return 'it has no new notes';
  return hasBass(outcome);
};

/** Each tune and each hit plays this many times as often as before. */
export function playsAgain(times: number): Check {
  return ({ before, after }) => {
    const ratio = after.notes.length / before.notes.length;
    return Math.abs(ratio - times) < 0.1 ? undefined : `it plays ${ratio.toFixed(1)} times`;
  };
}

function placeOf({ kind, points }: Shape): string {
  return `${kind} ${points.map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`).join(' ')}`;
}

/** Everything drawn before is still drawn in its place, in any colour. */
export const keepsPicture: Check = ({ before, after }) => {
  const drawn = new Set(after.shapes.map(placeOf));
  const lost = before.shapes.filter((shape) => !drawn.has(placeOf(shape)));
  return lost.length === 0 ? undefined : `${lost.length} shapes of the picture are gone`;
};

/** No block is added, taken away or changed. */
export const leavesBlocks: Check = ({ before, after }) =>
  JSON.stringify(before.project.blocks) === JSON.stringify(after.project.blocks)
    ? undefined
    : 'it changed the blocks';

export const leavesNoBlocks: Check = ({ after }) =>
  after.project.stacks.length === 0 ? undefined : 'blocks are still there';
