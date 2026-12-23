import { addFractions, isPlainObject, makeFraction, readFraction } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect } from 'vitest';
import { runMusicText } from './music-base';
import { projectText } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';

/** The tempo every test project plays at: the setting's default, in quarter notes per minute. */
const TEMPO = 90;
const SECONDS_PER_WHOLE_NOTE_AT_ONE_BPM = 240; // 4 quarter notes × 60 seconds

/** Runs a test project with one stack per list of blocks, plus any named actions, and checks nothing went wrong. */
export async function runStacks(stacks: TestBlock[][], actions: Record<string, TestBlock[]> = {}) {
  const result = await runMusicText(projectText(stacks, actions));
  expect(result.errors).toEqual([]);
  return result;
}

/** Where each note starts, in seconds, worked out from exact fractions at one tempo. */
export function exactStarts(
  noteValues: readonly string[],
  startSeconds = 0,
  bpm = TEMPO,
): number[] {
  let place = makeFraction(0, 1);
  return noteValues.map((noteValue) => {
    const start =
      startSeconds + (place.top * SECONDS_PER_WHOLE_NOTE_AT_ONE_BPM) / (place.bottom * bpm);
    place = addFractions(place, readFraction(noteValue) ?? makeFraction(0, 1));
    return start;
  });
}

/** The data of every `music.notePlayed` message, in order. */
export function notesPlayed(messages: readonly { name: string; data: PlainValue }[]) {
  return messages.filter((message) => message.name === 'music.notePlayed').map(({ data }) => data);
}

function printed(messages: readonly { name: string; data: PlainValue; runTime?: number }[]) {
  return messages.filter((message) => message.name === 'logic.printed');
}

/** The run time of every `logic.printed` message, in order. */
export function printTimes(
  messages: readonly { name: string; data: PlainValue; runTime?: number }[],
) {
  return printed(messages).map((message) => message.runTime);
}

/** The text of every `logic.printed` message, in order. */
export function printedTexts(messages: readonly { name: string; data: PlainValue }[]) {
  return printed(messages).map((message) => fieldOf(message.data, 'text'));
}

/** One field of a message's data, or null when it has none. */
export function fieldOf(data: PlainValue, field: string): PlainValue {
  return isPlainObject(data) ? (data[field] ?? null) : null;
}

/** Checks the notes played have these note values, each starting exactly where the fractions say. */
export function expectExactNotes(
  messages: readonly { name: string; data: PlainValue }[],
  noteValues: readonly string[],
  startSeconds = 0,
): void {
  const played = notesPlayed(messages).map((data) => ({
    start: fieldOf(data, 'start'),
    noteValue: fieldOf(data, 'noteValue'),
  }));
  const starts = exactStarts(noteValues, startSeconds);
  expect(played).toEqual(starts.map((start, index) => ({ start, noteValue: noteValues[index] })));
}
