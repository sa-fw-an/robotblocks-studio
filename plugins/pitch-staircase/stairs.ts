import { isPlainObject } from '@rbs/plugin-api';
import type { ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { FoundBlock } from '../tools/services';

/** One stair: its frequency, made from the frequency of a block in the setup times the ratio `top / bottom`. */
export type Stair = { hz: number; fromHz: number; top: number; bottom: number };

/** How a new stair is made from a clicked one: its frequency times `top / bottom`, like 3/2 for a fifth up. */
export type Ratio = { top: number; bottom: number };

// v3 keeps stairs from A0 to C10 (pitchstaircase.js MIN_FREQUENCY, MAX_FREQUENCY).
const LOWEST_HZ = 27.5;
const HIGHEST_HZ = 16744.04;
// Two stairs this close are the same stair, as in v3.
const SAME_HZ = 0.001;
// v3's pitch staircase block holds sol 3 when nothing else is inside.
const DEFAULT_PITCH = { name: 'sol', octave: 3 };

function hertzOf(pitch: { name: string; octave: number }, pitches: MusicPitchesService) {
  const semitones = pitches.semitonesOf(pitch);
  return semitones === undefined ? undefined : pitches.hertzOfSemitones(semitones);
}

// A pitch slot saves `{ name, octave }`; a plugged block reads as no stair (04 §11.4).
function readPitchHertz(slot: ProjectSlotValue | undefined, pitches: MusicPitchesService) {
  if (!isPlainObject(slot) || !('name' in slot) || !('octave' in slot)) return undefined;
  const { name, octave } = slot;
  if (typeof name !== 'string' || typeof octave !== 'number') return undefined;
  return hertzOf({ name, octave }, pitches);
}

function readHertz(block: ProjectBlock, pitches: MusicPitchesService): number | undefined {
  const { pitch, hz } = block.slots ?? {};
  if (block.name === 'music.pitch') return readPitchHertz(pitch, pitches);
  if (block.name === 'music.hertz' && typeof hz === 'number' && hz > 0) return hz;
  return undefined;
}

function startingStair(hz: number): Stair {
  return { hz, fromHz: hz, top: 1, bottom: 1 };
}

/** Whether a stair is already at this frequency. */
export function hasStairAt(stairs: readonly Stair[], hz: number): boolean {
  return stairs.some((stair) => Math.abs(stair.hz - hz) < SAME_HZ);
}

function highestFirst(stairs: readonly Stair[]): Stair[] {
  return stairs.toSorted((first, second) => second.hz - first.hz);
}

/** A stair for each pitch or hertz block in the tool block's mouth, highest first, as v3 builds them; sol 3 when there are none. */
export function readSetupStairs(
  setup: readonly FoundBlock[],
  pitches: MusicPitchesService,
): Stair[] {
  const stairs: Stair[] = [];
  for (const { block } of setup) {
    const hz = readHertz(block, pitches);
    if (hz !== undefined && !hasStairAt(stairs, hz)) stairs.push(startingStair(hz));
  }
  if (stairs.length > 0) return highestFirst(stairs);
  return [startingStair(hertzOf(DEFAULT_PITCH, pitches) ?? 0)];
}

function greatestDivisor(first: number, second: number): number {
  return second === 0 ? first : greatestDivisor(second, first % second);
}

/** The stair the ratio makes from this one, with its ratio in lowest terms. */
export function nextStair(from: Stair, ratio: Ratio): Stair {
  const top = from.top * ratio.top;
  const bottom = from.bottom * ratio.bottom;
  const divisor = greatestDivisor(top, bottom);
  return {
    hz: from.hz * (ratio.top / ratio.bottom),
    fromHz: from.fromHz,
    top: top / divisor,
    bottom: bottom / divisor,
  };
}

/** Whether a stair's frequency is inside v3's range, A0 to C10. */
export function isInRange(stair: Stair): boolean {
  return stair.hz >= LOWEST_HZ && stair.hz <= HIGHEST_HZ;
}

/** The stairs with this one added in its place, highest first. */
export function addStair(stairs: readonly Stair[], stair: Stair): Stair[] {
  return highestFirst([...stairs, stair]);
}

/** A typed ratio number: a whole number above 0, or `instead` (v3's 3 and 2) when it isn't one. */
export function readRatioNumber(text: string, instead: number): number {
  const typed = Math.floor(Number(text));
  return Number.isFinite(typed) && typed > 0 ? typed : instead;
}
