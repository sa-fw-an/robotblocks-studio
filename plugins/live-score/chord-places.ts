import { STEP_PIXELS, stepY } from './staff-layout';
import type { StaffRange } from './staff-layout';
import { dotStep } from './staff-symbols';
import type { PlannedSound } from './written-notes';

/** Half the width and height of an oval note head, in pixels. */
export const HEAD_RADIUS_X = 4.5;
export const HEAD_RADIUS_Y = 3.5;
/** How far a head moves sideways to clear one beside it, in pixels: the width of a head. */
export const HEAD_WIDTH = 2 * HEAD_RADIUS_X;
/** Where the middle of an accidental goes when nothing is in its way, in pixels from the note's. */
export const SIGN_X = -11;

// Heads fewer steps apart than a third touch.
const CLEAR_STEPS = 2;
// How far each accidental's outline reaches from its middle, in steps. A flat's thin tip reaches a
// little higher, where it is clear of the sign above.
const SIGN_REACH: Record<number, { left: number; right: number; up: number; down: number }> = {
  [-2]: { left: 1.4, right: 1.75, up: 4, down: 1 },
  [-1]: { left: 0.75, right: 1.1, up: 4, down: 1 },
  0: { left: 0.75, right: 0.75, up: 3, down: 3 },
  1: { left: 0.85, right: 0.85, up: 3, down: 3 },
  2: { left: 0.9, right: 0.9, up: 0.9, down: 0.9 },
};
// The room a sign keeps from another sign and from a head, in pixels.
const SIGN_GAP = 1;
const HEAD_GAP = 3;
// How much two shapes may touch, in pixels.
const TOUCH = 1;

/** One voice's note among those that start together on a staff: which way its stem points, and how far right the whole note is moved, in pixels. */
export type ChordNote = { sounds: readonly PlannedSound[]; isUp: boolean; shift: number };

// `gap` is how far left of it a sign stays, in pixels.
type Box = { left: number; right: number; top: number; bottom: number; gap: number };

function isSamePitch(first: PlannedSound, second: PlannedSound): boolean {
  return first.step === second.step && first.pitch?.alter === second.pitch?.alter;
}

// Two heads at one x cover each other a second apart, or as one line's C and C♯. One pitch twice shares a head.
function isTooClose(first: PlannedSound, second: PlannedSound): boolean {
  return Math.abs(first.step - second.step) < CLEAR_STEPS && !isSamePitch(first, second);
}

function highestFirst(sounds: readonly PlannedSound[]): PlannedSound[] {
  const alterOf = (sound: PlannedSound) => sound.pitch?.alter ?? 0;
  return sounds.toSorted(
    (first, second) => second.step - first.step || alterOf(second) - alterOf(first),
  );
}

// From the far end of the stem, each head takes the first column where it is clear; the second
// column is across the stem, right of an up stem and left of a down stem.
function placeHeads({ sounds, isUp }: ChordNote, range: StaffRange): void {
  const ordered = isUp ? highestFirst(sounds).reverse() : highestFirst(sounds);
  const lastYs: number[] = [];
  ordered.forEach((sound, index) => {
    const before = ordered[index - 1];
    if (before !== undefined && isSamePitch(before, sound)) {
      sound.headX = before.headX;
      return;
    }
    const y = stepY(range, sound.step);
    const free = lastYs.findIndex((lastY) => Math.abs(lastY - y) >= CLEAR_STEPS * STEP_PIXELS);
    const column = free === -1 ? lastYs.length : free;
    lastYs[column] = y;
    sound.headX = (isUp ? column : -column) * HEAD_WIDTH;
  });
}

/** Whether two voices' notes that start together cover each other's heads. One pitch in both can share its head only when `canShare`. */
export function doHeadsMeet(
  first: ChordNote,
  second: ChordNote,
  range: StaffRange,
  canShare: boolean,
): boolean {
  placeHeads(first, range);
  placeHeads(second, range);
  return first.sounds.some((sound) =>
    second.sounds.some((other) => {
      const apart = first.shift + (sound.headX ?? 0) - second.shift - (other.headX ?? 0);
      if (Math.abs(apart) >= HEAD_WIDTH) return false;
      return isTooClose(sound, other) || (!canShare && isSamePitch(sound, other));
    }),
  );
}

function headBox(x: number, y: number): Box {
  return {
    left: x - HEAD_RADIUS_X,
    right: x + HEAD_RADIUS_X,
    top: y - HEAD_RADIUS_Y,
    bottom: y + HEAD_RADIUS_Y,
    gap: HEAD_GAP,
  };
}

function signBox(sign: number, x: number, y: number): Box {
  const { left, right, up, down } = SIGN_REACH[sign] ?? { left: 0, right: 0, up: 0, down: 0 };
  return {
    left: x - left * STEP_PIXELS,
    right: x + right * STEP_PIXELS,
    top: y - up * STEP_PIXELS,
    bottom: y + down * STEP_PIXELS,
    gap: SIGN_GAP,
  };
}

function hasSign(sound: PlannedSound): boolean {
  return sound.sign !== undefined;
}

function overlaps(first: Box, second: Box): boolean {
  return (
    first.left + TOUCH < second.right &&
    second.left + TOUCH < first.right &&
    first.top < second.bottom &&
    second.top < first.bottom
  );
}

// Highest, lowest, second highest and so on, so the signs nearest the heads are the outer ones
// (Gould, "Behind Bars").
function outerFirst<Item>(items: readonly Item[]): Item[] {
  const left = [...items];
  const ordered: Item[] = [];
  while (left.length > 0) {
    const next = ordered.length % 2 === 0 ? left.shift() : left.pop();
    if (next !== undefined) ordered.push(next);
  }
  return ordered;
}

// C and C♯ together need both signs, or no reader could tell which head is which.
function signBothAlters(sounds: readonly PlannedSound[]): void {
  sounds.forEach((sound, index) => {
    const isClash = sounds.some(({ step, pitch }) => {
      return step === sound.step && pitch?.alter !== sound.pitch?.alter;
    });
    const isRepeat = sounds.slice(0, index).some((before) => isSamePitch(before, sound));
    if (isClash && !isRepeat) sound.sign = sound.pitch?.alter;
  });
}

// Moves a sign left until it is clear of every head and sign, and gives its x.
function clearSignX(sign: number, fromX: number, y: number, boxes: Box[]): number {
  let x = fromX;
  let box = signBox(sign, x, y);
  let inWay = boxes.find((other) => overlaps(box, other));
  while (inWay !== undefined) {
    x -= box.right - inWay.left + inWay.gap;
    box = signBox(sign, x, y);
    inWay = boxes.find((other) => overlaps(box, other));
  }
  boxes.push(box);
  return x;
}

function placeSigns(together: readonly ChordNote[], range: StaffRange): void {
  const shiftOf = new Map(
    together.flatMap(({ sounds, shift }) => sounds.map((sound) => [sound, shift] as const)),
  );
  const boxes = [...shiftOf].map(([{ headX = 0, step }, shift]) =>
    headBox(shift + headX, stepY(range, step)),
  );
  for (const sound of outerFirst(highestFirst([...shiftOf.keys()].filter(hasSign)))) {
    const { sign = 0, headX = 0, step } = sound;
    const shift = shiftOf.get(sound) ?? 0;
    const nearest = shift + Math.min(0, headX) + SIGN_X;
    sound.signX = clearSignX(sign, nearest, stepY(range, step), boxes) - shift;
  }
}

// A head on a line has its dot in the space above, or below when the head above took that one.
function placeDots(note: ChordNote, together: readonly ChordNote[]): void {
  const taken = new Map<number, number>();
  for (const sound of highestFirst(note.sounds)) {
    const above = dotStep(sound.step);
    const isTaken = [...taken.values()].includes(above);
    const own = taken.get(sound.step) ?? (isTaken && above > sound.step ? sound.step - 1 : above);
    taken.set(sound.step, own);
    sound.dotStep = own;
  }
  const dots = [...taken.values()];
  // The dots stand in one column, right of the note's own heads and of any other head beside a dot.
  const heads = together.flatMap((other) =>
    other.sounds
      .filter(({ step }) => other === note || dots.some((dot) => Math.abs(dot - step) <= 1))
      .map(({ headX = 0 }) => other.shift + headX - note.shift),
  );
  for (const sound of note.sounds) sound.dotX = Math.max(0, ...heads);
}

// How far the chord reaches, for its ties and its bar line.
function setReach({ sounds, shift }: ChordNote): void {
  const heads = sounds.map(({ headX = 0 }) => shift + headX);
  const signs = sounds.filter(hasSign).map(({ signX = SIGN_X }) => shift + signX);
  const left = Math.min(...heads);
  const reach = {
    left,
    right: Math.max(...heads),
    signs: Math.max(0, SIGN_X - Math.min(...signs)),
  };
  for (const sound of sounds) sound.reach = reach;
}

/** Places the heads, accidentals and dots of the notes that start together on a staff, so that none covers another. */
export function placeChord(together: readonly ChordNote[], range: StaffRange): void {
  const sounds = together.flatMap((note) => note.sounds);
  const isAlone = sounds.length < 2 && together.every(({ shift }) => shift === 0);
  if (isAlone) return;
  for (const note of together) placeHeads(note, range);
  signBothAlters(sounds);
  placeSigns(together, range);
  for (const note of together) {
    placeDots(note, together);
    setReach(note);
  }
}

/** How much further left than a single accidental a chord's accidentals reach, in pixels: the room to leave before it. */
export function signRoom(sounds: readonly PlannedSound[]): number {
  return Math.max(0, ...sounds.map(({ reach }) => reach?.signs ?? 0));
}
