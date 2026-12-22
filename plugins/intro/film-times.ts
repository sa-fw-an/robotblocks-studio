import { SOFT_BLOCKS } from './colors';
import type { BlockPair } from './colors';

/** One block of the story's program: its colour, its words (a text key), when it snaps in, and its sound. */
export type StoryBlock = {
  colors: BlockPair;
  label: string;
  snapAt: number;
  hz: number;
  isDrum: boolean;
};

// Times are in seconds from the start of the film.

/** The program that wakes the world: Start, three notes and a drum, then pen down. */
export const STORY_BLOCKS: readonly StoryBlock[] = [
  {
    colors: SOFT_BLOCKS['logic.action'],
    label: 'blocks.start',
    snapAt: 4.3,
    hz: 261.63,
    isDrum: false,
  },
  {
    colors: SOFT_BLOCKS['music.pitch'],
    label: 'blocks.noteC',
    snapAt: 5.6,
    hz: 523.25,
    isDrum: false,
  },
  {
    colors: SOFT_BLOCKS['music.pitch'],
    label: 'blocks.noteE',
    snapAt: 6.3,
    hz: 659.25,
    isDrum: false,
  },
  { colors: SOFT_BLOCKS['drums.drum'], label: 'blocks.drum', snapAt: 7.0, hz: 110, isDrum: true },
  {
    colors: SOFT_BLOCKS['music.pitch'],
    label: 'blocks.noteG',
    snapAt: 7.7,
    hz: 783.99,
    isDrum: false,
  },
  {
    colors: SOFT_BLOCKS['turtle.pen'],
    label: 'blocks.penDown',
    snapAt: 8.4,
    hz: 1046.5,
    isDrum: false,
  },
];

/** The turtle wakes, then walks and draws for DRAW_SECONDS. */
export const WAKE_AT = 10.2;
export const DRAW_AT = 11;
export const DRAW_SECONDS = 5;

/** The notes that play while the turtle draws, spread evenly over the drawing. */
export const TRAIL_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

/** The lines of the drawing fill in and become the solid logo, one part after another. */
export const LOGO_AT = { square: 16.35, start: 16.6, play: 16.85, note: 17.1 };
export const FILL_SECONDS = 0.45;

/** Then the logo flies to its place in the title, and the letters come up beside it. */
export const FLY_AT = 17.5;
export const FLY_SECONDS = 1.2;
export const LETTERS_AT = 18.2;
export const LETTER_GAP = 0.05;
export const LETTER_RISE_SECONDS = 0.45;

/** When the last of `letterCount` letters is in its place. */
export function titleDoneAt(letterCount: number): number {
  return LETTERS_AT + (letterCount - 1) * LETTER_GAP + LETTER_RISE_SECONDS;
}

/** The frame the still intro shows, with reduced motion: the morning come, the turtle back on its hill. */
export const STILL_AT = 20.4;

/** How long the film plays before it fades out, in milliseconds. */
export const FILM_MS = 21500;
